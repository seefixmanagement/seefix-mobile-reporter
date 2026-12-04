import { Component, computed, input, output, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonNote, IonTitle, IonToolbar } from '@ionic/angular';
import { allPassed, passed, photoStatus, ReportPhoto } from '../image-authenticity/image-authenticity.model';

@Component({
  selector: 'app-report-photos-modal',
  templateUrl: './report-photos-modal.component.html',
  styleUrls: ['./report-photos-modal.component.scss'],
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonFooter, IonButton, IonIcon, IonNote],
})
export class ReportPhotosModalComponent {
  readonly photos = input.required<ReportPhoto[]>();
  readonly maxImages = input.required<number>();
  readonly add = output<void>();
  readonly remove = output<ReportPhoto>();
  readonly replace = output<ReportPhoto>();
  readonly closed = output<void>();
  readonly accepted = computed(() => this.photos().filter(passed).length);
  readonly valid = computed(() => allPassed(this.photos()));
  readonly preview = signal<ReportPhoto | null>(null);
  readonly status = photoStatus;
  readonly isPassed = passed;
}
