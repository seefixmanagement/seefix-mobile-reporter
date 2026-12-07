import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActionSheetController } from '@ionic/angular';
import { vi } from 'vitest';
import { ConnectivityService } from '../../../core/connectivity/connectivity.service';
import { PhotoPickerService } from '../new-report/photo-picker.service';
import { ImageDescriptionService } from '../image-description/image-description.service';
import type { ImageDescription } from '../image-description/image-description.model';
import { ImageAuthenticityService } from '../image-authenticity/image-authenticity.service';
import { ImageAuthenticityResult, ReportPhoto } from '../image-authenticity/image-authenticity.model';
import { SelectPictureModalComponent } from './select-picture-modal.component';

describe('SelectPictureModalComponent', () => {
  const photo: ReportPhoto = { id: 'photo', blob: new Blob(['image'], {type:'image/jpeg'}), fileName:'photo.jpg', mimeType:'image/jpeg', size:5, previewUrl:'' };
  const accepted: ImageAuthenticityResult = {imageDigest:'a'.repeat(64),detectionId:'job-1',status:'passed',finalLabel:'Real',aiScore:3.33,confidence:96.67,verifiedAt:'2026-12-05T00:00:00Z'};
  const setup = (initial: ReportPhoto[], result = accepted, offline = false) => {
    const picker = { takePhoto: vi.fn().mockResolvedValue(photo), chooseFromGallery: vi.fn().mockResolvedValue({ photos: [photo], rejected: 0 }), release: vi.fn() };
    const scan = vi.fn().mockResolvedValue(result);
    const describe = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({imports:[SelectPictureModalComponent],providers:[
      {provide: PhotoPickerService, useValue:picker},
      {provide: ImageAuthenticityService, useValue:{scan}},
      {provide: ImageDescriptionService, useValue:{describe}},
      {provide: ConnectivityService, useValue:{state:signal(offline?'offline':'online')}},
      {provide: ActionSheetController, useValue:{create:async()=>({present:async()=>undefined,onDidDismiss:async()=>({data:'gallery'})})}},
    ]});
    const fixture = TestBed.createComponent(SelectPictureModalComponent);
    fixture.componentRef.setInput('photos',initial);
    const component = fixture.componentInstance;
    const changed = vi.fn();
    const completed = vi.fn();
    const closed = vi.fn();
    const scanning = vi.fn();
    component.closed.subscribe(closed);
    component.scanningChanged.subscribe(scanning);
    component.changed.subscribe(changed);
    component.completed.subscribe(completed);
    return {fixture,component,picker,scan,describe,changed,completed,closed,scanning};
  };
  it('does not contact the detector on selection', async () => {
    const {component,scan,changed,completed} = setup([]);
    await component.choose();
    expect(scan).not.toHaveBeenCalled();
    expect(changed).toHaveBeenCalledWith(photo);
    expect(completed).not.toHaveBeenCalled();
  });
  it('starts optional caption only after quality and authenticity pass, then attaches the digest-matched caption', async () => {
    const {component, scan, describe, changed, completed} = setup([photo]);
    let finishScan!: (result: ImageAuthenticityResult) => void;
    let finishDescription!: (result: ImageDescription) => void;
    scan.mockImplementationOnce(() => new Promise(resolve => { finishScan = resolve; }));
    describe.mockImplementationOnce(() => new Promise(resolve => { finishDescription = resolve; }));
    const task = component.retry();
    await vi.waitFor(() => {
      expect(scan).toHaveBeenCalledTimes(1);
      expect(describe).not.toHaveBeenCalled();
    });
    finishScan(accepted);
    await vi.waitFor(()=>expect(describe).toHaveBeenCalledTimes(1));
    const caption: ImageDescription = {provider:'deepai', imageDigest:accepted.imageDigest, description:'Rubble covers the steps.', generatedAt:accepted.verifiedAt!};
    expect(completed).not.toHaveBeenCalled();
    finishDescription(caption);
    await task;
    expect(changed).toHaveBeenLastCalledWith({...photo, authenticity:accepted, imageDescription:caption});
    expect(completed).toHaveBeenCalledTimes(1);
  });
  it('an unavailable or mismatched caption does not block an authentic photo', async () => {
    const {component, describe, changed, completed} = setup([photo]);
    describe.mockResolvedValueOnce({provider:'deepai',imageDigest:'b'.repeat(64),description:'Unrelated photo.',generatedAt:accepted.verifiedAt!});
    await component.retry();
    expect(changed).toHaveBeenLastCalledWith({...photo,authenticity:accepted});
    expect(completed).toHaveBeenCalledTimes(1);
  });
  it('caption failure never bypasses authenticity rejection', async () => {
    const rejected: ImageAuthenticityResult = {...accepted,status:'rejected',finalLabel:'AI-generated'};
    const {component,describe,completed} = setup([photo],rejected);
    await component.retry();
    expect(describe).not.toHaveBeenCalled();
    expect(completed).not.toHaveBeenCalled();
    expect(component.resultMode()).toBe(true);
  });
  it('unlocks navigation before emitting successful completion and ignores Back while scanning', async () => {
    const {component,scan,closed,completed,scanning} = setup([photo]);
    let finish!: (result: ImageAuthenticityResult) => void;
    scan.mockImplementationOnce(() => new Promise<ImageAuthenticityResult>(resolve => { finish = resolve; }));
    const task = component.choose();
    await vi.waitFor(() => expect(component.busy()).toBe(true));
    component.close();
    expect(closed).not.toHaveBeenCalled();
    expect(scanning).toHaveBeenLastCalledWith(true);
    component.completed.subscribe(() => expect(component.busy()).toBe(false));
    finish(accepted);
    await task;
    expect(scanning.mock.calls).toEqual([[true],[false]]);
    expect(completed).toHaveBeenCalledTimes(1);
  });
  it('hides previously accepted photos when selecting additional images', () => {
    const {fixture,component} = setup([{...photo,authenticity:accepted}]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(component.pending()).toEqual([]);
    expect(root.querySelector('.rejected-photos')).toBeNull();
    expect(root.querySelector('ion-footer')).not.toBeNull();
    expect(root.textContent).toContain('Take or choose a photo');
    expect(root.textContent).not.toContain('Screening passed');
  });
  it('shows the rejected photo, Retry and explicit human review buttons', () => {
    const rejected: ReportPhoto = {...photo,id:'bad',authenticity:{...accepted,status:'rejected',finalLabel:'AI-generated'}};
    const {fixture,component} = setup([{...photo,authenticity:accepted},rejected]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.rejected-photo')).toHaveLength(1);
    expect(root.querySelector('ion-footer ion-button.regular')?.textContent).toContain('Continue for review');
    expect(root.querySelectorAll('ion-footer ion-button').length).toBeGreaterThanOrEqual(2);
    expect(root.querySelector('ion-footer ion-button[aria-label="Continue for human review"]')).not.toBeNull();
    expect(component.canReview()).toBe(true);
    const review=vi.fn();component.reviewRequested.subscribe(review);component.requestReview();expect(review).toHaveBeenCalledTimes(1);
    expect(root.querySelector('.landscape-retry ion-button')?.getAttribute('aria-label')).toBe('Check photos (optional)');
    expect(root.querySelector('.picture-copy')).not.toBeNull();
    expect(root.querySelector('.picture-media')).not.toBeNull();
    expect(root.textContent).not.toContain('Screening passed');
    expect(root.textContent).not.toContain('AI score:');
  });
  it('retains rejected photo preview and never emits completion', async () => {
    const result: ImageAuthenticityResult = {...accepted,status:'rejected',finalLabel:'AI-generated'};
    const {component,changed,completed} = setup([photo],result);
    await component.retry();
    expect(changed).toHaveBeenCalledWith({...photo,authenticity:result});
    expect(component.resultMode()).toBe(true);
    expect(completed).not.toHaveBeenCalled();
  });
  it('keeps offline photos locally without running detector', async () => {
    const {component,scan,describe,changed,completed} = setup([],accepted,true);
    await component.choose();
    expect(changed).toHaveBeenCalledWith(photo);
    expect(scan).not.toHaveBeenCalled();
    expect(describe).not.toHaveBeenCalled();
    expect(completed).not.toHaveBeenCalled();
    expect(component.message()).toContain('offline');
  });
  it('continues without screening and never fabricates a PASS',()=>{const {component,scan,completed}=setup([photo]);component.continueWithoutScreening();expect(scan).not.toHaveBeenCalled();expect(completed).toHaveBeenCalledTimes(1);});
  it('does not scan already-accepted photos when adding another', async () => {
    const old = {...photo,id:'old',authenticity:accepted};
    const {component,scan,completed} = setup([old,photo]);
    await component.retry();
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan.mock.calls[0][0]).toEqual(photo);
    expect(completed).toHaveBeenCalledTimes(1);
  });
});
