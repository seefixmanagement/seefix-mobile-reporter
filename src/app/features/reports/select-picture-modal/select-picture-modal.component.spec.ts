import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActionSheetController } from '@ionic/angular';
import { vi } from 'vitest';
import { ConnectivityService } from '../../../core/connectivity/connectivity.service';
import { PhotoPickerService } from '../new-report/photo-picker.service';
import { ImageAuthenticityService } from '../image-authenticity/image-authenticity.service';
import { ImageAuthenticityResult, ReportPhoto } from '../image-authenticity/image-authenticity.model';
import { SelectPictureModalComponent } from './select-picture-modal.component';

describe('SelectPictureModalComponent', () => {
  const photo: ReportPhoto = { id: 'photo', blob: new Blob(['image'], {type:'image/jpeg'}), fileName:'photo.jpg', mimeType:'image/jpeg', size:5, previewUrl:'' };
  const accepted: ImageAuthenticityResult = {imageDigest:'a'.repeat(64),detectionId:'job-1',status:'passed',finalLabel:'Real',aiScore:3.33,confidence:96.67,verifiedAt:'2026-12-05T00:00:00Z'};
  const setup = (initial: ReportPhoto[], result = accepted, offline = false) => {
    const picker = { takePhoto: vi.fn().mockResolvedValue(photo), chooseFromGallery: vi.fn().mockResolvedValue({ photos: [photo], rejected: 0 }), release: vi.fn() };
    const scan = vi.fn().mockResolvedValue(result);
    TestBed.configureTestingModule({imports:[SelectPictureModalComponent],providers:[
      {provide: PhotoPickerService, useValue:picker},
      {provide: ImageAuthenticityService, useValue:{scan}},
      {provide: ConnectivityService, useValue:{state:signal(offline?'offline':'online')}},
      {provide: ActionSheetController, useValue:{create:async()=>({present:async()=>undefined,onDidDismiss:async()=>({data:'gallery'})})}},
    ]});
    const fixture = TestBed.createComponent(SelectPictureModalComponent);
    fixture.componentRef.setInput('photos',initial);
    const component = fixture.componentInstance;
    const changed = vi.fn();
    const completed = vi.fn();
    component.changed.subscribe(changed);
    component.completed.subscribe(completed);
    return {fixture,component,picker,scan,changed,completed};
  };
  it('automatically scans a picked photo and emits completion only after passing', async () => {
    const {component,scan,changed,completed} = setup([]);
    await component.choose();
    expect(scan).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledWith(photo);
    expect(changed).toHaveBeenCalledWith({...photo,authenticity:accepted});
    expect(completed).toHaveBeenCalledTimes(1);
  });
  it('retains rejected photo preview and never emits completion', async () => {
    const result: ImageAuthenticityResult = {...accepted,status:'rejected',finalLabel:'AI-generated'};
    const {component,changed,completed} = setup([],result);
    await component.choose();
    expect(changed).toHaveBeenCalledWith({...photo,authenticity:result});
    expect(component.resultMode()).toBe(true);
    expect(completed).not.toHaveBeenCalled();
  });
  it('keeps offline photos locally without running detector', async () => {
    const {component,scan,changed,completed} = setup([],accepted,true);
    await component.choose();
    expect(changed).toHaveBeenCalledWith(photo);
    expect(scan).not.toHaveBeenCalled();
    expect(completed).not.toHaveBeenCalled();
    expect(component.message()).toContain('offline');
  });
  it('does not scan already-accepted photos when adding another', async () => {
    const old = {...photo,id:'old',authenticity:accepted};
    const {component,scan,completed} = setup([old]);
    await component.choose();
    expect(scan).toHaveBeenCalledTimes(1);
    expect(scan.mock.calls[0][0]).toEqual(photo);
    expect(completed).toHaveBeenCalledTimes(1);
  });
});
