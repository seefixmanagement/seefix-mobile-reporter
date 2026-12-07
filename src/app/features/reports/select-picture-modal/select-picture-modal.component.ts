import { Component, OnDestroy, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ActionSheetController, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonNote, IonProgressBar, IonTitle, IonToolbar } from '@ionic/angular';
import { APP_ENVIRONMENT } from '../../../core/config/app-environment';
import { ConnectivityService } from '../../../core/connectivity/connectivity.service';
import { ImageRejectedError, PhotoPermissionError, PhotoPickerService } from '../new-report/photo-picker.service';
import { ImageDescriptionService } from '../image-description/image-description.service';
import { descriptionForDigest } from '../image-description/image-description.model';
import { ImageAuthenticityService } from '../image-authenticity/image-authenticity.service';
import { allPassed, passed, photoStatus, ReportPhoto, canRequestReview } from '../image-authenticity/image-authenticity.model';

@Component({
  selector: 'app-select-picture-modal',
  templateUrl: './select-picture-modal.component.html',
  styleUrls: ['./select-picture-modal.component.scss'],
  imports: [ IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonFooter, IonButton, IonIcon, IonNote, IonProgressBar],
})
export class SelectPictureModalComponent implements OnDestroy {
  private readonly env = inject(APP_ENVIRONMENT);
  private readonly picker = inject(PhotoPickerService);
  private readonly sheets = inject(ActionSheetController);
  private readonly detector = inject(ImageAuthenticityService);
  private readonly describer = inject(ImageDescriptionService);
  private readonly connectivity = inject(ConnectivityService);
  readonly photos = input.required<ReportPhoto[]>();
  readonly initial = input(true);
  /** Opening from the grid can immediately launch the existing camera/gallery action sheet. */
  readonly autoChoose = input(false);
  readonly maxSelection = input<number | null>(null);
  readonly changed = output<ReportPhoto>();
  readonly removed = output<ReportPhoto>();
  readonly completed = output<void>();
  readonly reviewRequested = output<void>();
  readonly canReview = computed(() => canRequestReview(this.photos()));
  readonly scanningChanged = output<boolean>();
  readonly closed = output<void>();
  readonly saved = output<void>();
  readonly busy = signal(false);
  readonly picking = signal(false);
  readonly message = signal('');
  readonly stage = signal('Preparing image…');
  readonly processed = signal(0);
  readonly total = signal(0);
  readonly currentIndex = computed(() => Math.min(this.total(), this.processed() + 1));
  readonly activePhoto = signal<ReportPhoto | null>(null);
  readonly resultMode = signal(false);
  readonly offline = computed(() => this.connectivity.state() === 'offline');
  readonly maxImages = computed(() => this.maxSelection() ?? this.env.maxReportImages);
  readonly maxUploadMb = this.env.maxUploadMb;
  readonly descriptionEnabled = !!this.env.imageDescriptionEnabled;
  readonly remaining = computed(() => this.maxImages() - this.photos().length);
  readonly pending = computed(() => this.photos().filter(photo => !passed(photo)));
  readonly hasRejected = computed(() => this.pending().some(photo => photo.authenticity?.status === 'rejected'));
  readonly hasUnavailable = computed(() => this.pending().some(photo => !['rejected', 'invalid', 'quality_review'].includes(photo.authenticity?.status ?? '')));
  readonly status = photoStatus;
  private controller: AbortController | null = null;
  private destroyed = false;
  private resumeOnReconnect = false;
  private autoChooseStarted = false;

  constructor() {
    effect(() => {
      if (this.autoChoose() && !this.autoChooseStarted) {
        this.autoChooseStarted = true;
        untracked(() => {
          if (!this.pending().length && this.remaining() > 0) void this.choose();
        });
      }
    });
    effect(() => {
      if (!this.offline() && this.resumeOnReconnect && !this.busy() && !this.picking()) {
        this.resumeOnReconnect = false;
        void this.scan(this.photos());
      }
    });
  }

  async choose(retained = this.photos().slice()): Promise<void> {
    const slots = this.maxImages() - retained.length;
    if (this.busy() || this.picking() || slots <= 0) return;
    this.picking.set(true);
    this.message.set('');
    try {
      const sheet = await this.sheets.create({ header: 'Add a photo', buttons: [
        { text: 'Take Photo', icon: 'camera-outline', data: 'camera' },
        { text: 'Choose from Gallery', icon: 'images-outline', data: 'gallery' },
        { text: 'Cancel', role: 'cancel' },
      ] });
      await sheet.present();
      const { data } = await sheet.onDidDismiss<'camera' | 'gallery'>();
      if (!data || this.destroyed) return;
      const result = data === 'camera' ? { photos: [await this.picker.takePhoto()].filter(p => p !== null), rejected: 0 } : await this.picker.chooseFromGallery(slots);
      const added = result.photos.slice(0, slots);
      if (this.destroyed) { result.photos.forEach(p => this.picker.release(p)); return; }
      if (result.rejected) this.message.set('Some photos did not meet the format or size requirements.');
      if (!added.length) return;
      for (const photo of added) this.changed.emit(photo);
      await this.scan([...retained, ...added]);
    } catch (error) {
      this.message.set(error instanceof PhotoPermissionError ? 'Allow camera and photo access in your device settings.' :
        error instanceof ImageRejectedError ? 'Choose a supported photo within the size limit.' : 'Could not open the photo. Please try again.');
    } finally { this.picking.set(false); }
  }
  async retry(): Promise<void> {
    if (this.busy() || this.picking()) return;
    // A rejected or invalid image must be replaced, not repeatedly resubmitted to the detector.
    const photos = this.photos();
    const needsReplacement = photos.some(photo => ['rejected', 'invalid', 'quality_review'].includes(photo.authenticity?.status ?? ''));
    for (const photo of photos) if (['rejected', 'invalid', 'quality_review'].includes(photo.authenticity?.status ?? '')) this.removed.emit(photo);
    const retained = photos.filter(photo => !['rejected', 'invalid', 'quality_review'].includes(photo.authenticity?.status ?? ''));
    this.resultMode.set(false);
    this.message.set('');
    if (retained.some(photo => !passed(photo))) await this.scan(retained);
    else if (needsReplacement || !retained.length) await this.choose(retained);
    else if (allPassed(retained)) this.completed.emit();
  }
  requestReview(): void {
    if(!this.busy() && !this.picking() && this.canReview()) this.reviewRequested.emit();
  }
  close(save = false): void {
    if (this.busy() || this.picking()) return;
    this.controller?.abort();
    if (save) this.saved.emit(); else this.closed.emit();
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.controller?.abort();
  }

  private async scan(photos: ReportPhoto[]): Promise<void> {
    if (this.busy() || this.destroyed) return;
    const pending = photos.filter(photo => !passed(photo) && !['rejected', 'invalid', 'quality_review'].includes(photo.authenticity?.status ?? ''));
    if (this.offline()) {
      this.resumeOnReconnect = true;
      this.resultMode.set(true);
      this.message.set('You are offline. Save your photos as a draft and verify when connected.');
      return;
    }
    if (!pending.length) { if (allPassed(photos)) this.completed.emit(); return; }
    this.controller = new AbortController();
    const signal = this.controller.signal;
    this.busy.set(true);
    this.scanningChanged.emit(true);
    this.resultMode.set(false);
    this.processed.set(0);
    this.total.set(pending.length);
    const completed = new Map<string, ReportPhoto>();
    let shouldComplete = false;
    // One active upload per device: avoid bursting the free service; other users are independent.
    try {
      for (const photo of pending) {
        if (signal.aborted || this.destroyed) break;
        this.activePhoto.set(photo);
        this.stage.set('Checking image quality…');
        const result = await this.detector.scan(photo, (authenticity, stage) => {
          if (signal.aborted || this.destroyed) return;
          this.stage.set(stage === 'uploading' ? 'Uploading image…' : 'Analyzing image…');
          this.changed.emit({ ...photo, authenticity });
        }, signal);
        const imageDescription = result.status === 'passed' && !signal.aborted ? await this.describer.describe(photo, signal).catch(() => undefined) : undefined;
        if (signal.aborted || this.destroyed) break;
        const matched = descriptionForDigest(imageDescription, result.imageDigest)
          ?? descriptionForDigest(photo.imageDescription, result.imageDigest);
        const updated = { ...photo, authenticity: result };
        if (matched) updated.imageDescription = matched;
        else delete updated.imageDescription;
        completed.set(photo.id, updated);
        this.changed.emit(updated);
        this.processed.update(count => count + 1);
        if (result.retryAt && result.retryAt > Date.now()) break;
      }
      if (!signal.aborted && !this.destroyed) {
        const final = photos.map(photo => completed.get(photo.id) ?? photo);
        shouldComplete = allPassed(final);
        if (!shouldComplete) this.resultMode.set(true);
      }
    } finally {
      this.busy.set(false);
      this.activePhoto.set(null);
      this.controller = null;
      this.scanningChanged.emit(false);
    }
    // Unlock the modal before emitting completion, so Ionic cannot reject its dismissal.
    if (shouldComplete && !this.destroyed && !signal.aborted) this.completed.emit();
  }
}
