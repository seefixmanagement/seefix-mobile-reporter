import { TestBed } from '@angular/core/testing';
import { ReportPhoto } from '../image-authenticity/image-authenticity.model';
import { ReportPhotosModalComponent } from './report-photos-modal.component';

describe('ReportPhotosModalComponent', () => {
  it('counts accepted images and excludes pending images from the badge', () => {
    TestBed.configureTestingModule({imports:[ReportPhotosModalComponent]});
    const fixture = TestBed.createComponent(ReportPhotosModalComponent);
    const raw: ReportPhoto = {id:'pending',blob:new Blob(['photo']),fileName:'photo.jpg',mimeType:'image/jpeg',size:5,previewUrl:''};
    const real: ReportPhoto = {...raw,id:'real',authenticity:{imageDigest:'a'.repeat(64),detectionId:'job-1',status:'passed',finalLabel:'Real',aiScore:3.33,confidence:96.67,verifiedAt:'2026-12-05T00:00:00Z'}};
    fixture.componentRef.setInput('photos',[real,raw]);
    fixture.componentRef.setInput('maxImages',5);
    const component = fixture.componentInstance;
    expect(component.accepted()).toBe(1);
    expect(component.valid()).toBe(false);
    fixture.componentRef.setInput('photos',[real]);
    expect(component.accepted()).toBe(1);
    expect(component.valid()).toBe(true);
  });
});
