import { Component, computed, input, output, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular';
import { allPassed, passed, ReportPhoto, reviewable, photoStatus } from '../image-authenticity/image-authenticity.model';

@Component({
  selector: 'app-report-photos-modal',
  templateUrl: './report-photos-modal.component.html',
  styleUrls: ['./report-photos-modal.component.scss'],
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonButton, IonIcon],
})
export class ReportPhotosModalComponent {
  readonly photos = input.required<ReportPhoto[]>();
  readonly maxImages = input.required<number>();
  readonly reviewOnly = input(false);
  readonly statusLabel = photoStatus;
  readonly add = output<void>();
  readonly remove = output<ReportPhoto>();
  readonly closed = output<void>();
  readonly acceptedPhotos = computed(() => this.photos().filter(photo => passed(photo) || (this.reviewOnly() && reviewable(photo))));
  readonly accepted = computed(() => this.acceptedPhotos().length);
  readonly canAdd = computed(() => this.accepted() < this.maxImages());
  readonly valid = computed(() => allPassed(this.photos()));
  readonly preview = signal<ReportPhoto | null>(null);
}
