import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import { vi } from 'vitest';
import { APP_ENVIRONMENT } from '../../../core/config/app-environment';
import type { ReportPhoto } from '../image-authenticity/image-authenticity.model';
import { sha256Hex } from '../outbox/report-outbox.store';
import { boundedDescription, notesWithDescriptions } from './image-description.model';
import { DESCRIBE_IMAGE, ImageDescriptionService, parseDescription } from './image-description.service';

describe('Optional DeepAI caption', () => {
  const photo: ReportPhoto = { id:'photo', blob:new Blob(['image'],{type:'image/jpeg'}), fileName:'private-name.jpg', mimeType:'image/jpeg', size:5, previewUrl:'' };
  const text = 'Rubble covers the staircase.';
  const generatedAt = '2026-12-05T00:00:00Z';
  const setup = (enabled=true) => {
    TestBed.configureTestingModule({providers:[{provide:APP_ENVIRONMENT,useValue:{imageDescriptionEnabled:enabled}}]});
    vi.spyOn(Capacitor,'isNativePlatform').mockReturnValue(false);
    return TestBed.inject(ImageDescriptionService);
  };
  afterEach(() => {vi.restoreAllMocks();vi.unstubAllGlobals();});

  it('sends original bytes with a fixed prompt and no private metadata or credentials', async () => {
    const service=setup();
    const request=vi.fn().mockResolvedValue(new Response(JSON.stringify({success:true,descriptions:[text]})));
    vi.stubGlobal('fetch',request);
    const result=await service.describe(photo,new AbortController().signal);
    const [url,options]=request.mock.calls[0];
    expect(url).toBe(DESCRIBE_IMAGE);
    expect(options.credentials).toBe('omit');
    expect(options.redirect).toBe('error');
    expect([...options.body.keys()]).toEqual(['image','tool_description']);
    expect(options.body.get('image').name).toBe('report-photo.jpg');
    expect(await options.body.get('image').text()).toBe('image');
    expect(result).toMatchObject({provider:'deepai',description:text,imageDigest:await sha256Hex(await photo.blob.arrayBuffer())});
    expect(await service.describe({...photo,imageDescription:result},new AbortController().signal)).toEqual(result);
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('does not send when disabled or cancelled', async () => {
    const service=setup(false);
    const request=vi.fn();
    vi.stubGlobal('fetch',request);
    expect(await service.describe(photo,new AbortController().signal)).toBeUndefined();
    expect(request).not.toHaveBeenCalled();
  });
  it('respects a rate-limit response and does not retry', async () => {
    const service=setup();
    const request=vi.fn().mockResolvedValue(new Response('',{status:429,headers:{'Retry-After':'60'}}));
    vi.stubGlobal('fetch',request);
    expect(await service.describe(photo,new AbortController().signal)).toBeUndefined();
    expect(await service.describe(photo,new AbortController().signal)).toBeUndefined();
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('the optional caption is unavailable on CORS or provider failure', async () => {
    const service=setup();
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    expect(await service.describe(photo,new AbortController().signal)).toBeUndefined();
  });
  it('rejects unsupported response, removes control characters and avoids splitting long sentences', () => {
    expect(parseDescription({success:false,descriptions:[text]})).toBeUndefined();
    expect(parseDescription({success:true,descriptions:[12]})).toBeUndefined();
    expect(boundedDescription('A wall. '+ 'x'.repeat(700))).toBe('A wall.');
    expect(boundedDescription('x'.repeat(701))).toBeUndefined();
  });
  it('composes only matching captions within the notes limit, preserving all human text', () => {
    const caption={provider:'deepai' as const,imageDigest:'a'.repeat(64),description:text,generatedAt};
    const notes=notesWithDescriptions('Human notes.',[{digest:'a'.repeat(64),imageDescription:caption},{digest:'b'.repeat(64),imageDescription:caption}]);
    expect(notes).toBe('Human notes.\n\nSupplemental AI image descriptions (DeepAI; unverified, not reporter statements):\nPhoto 1: '+text);
    expect(notesWithDescriptions('x'.repeat(4000),[{digest:'a'.repeat(64),imageDescription:caption}])).toBe('x'.repeat(4000));
    expect(notesWithDescriptions(null,[{digest:'b'.repeat(64),imageDescription:caption}])).toBeNull();
  });
});
