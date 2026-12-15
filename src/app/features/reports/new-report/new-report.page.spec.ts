import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import { SessionStore } from '../../../core/auth/session.store';
import { AppResumeService } from '../../../core/lifecycle/app-resume.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { ConnectivityService, SLOW_REQUEST_MS } from '../../../core/connectivity/connectivity.service';
import { waitingItem } from '../../../testing/fixtures/outbox.fixture';
import { REPORTER_USER, apiUrl, navControllerStub, provideNavControllerStub } from '../../../testing/test-helpers';
import { ReferenceStore } from '../../reference/reference.store';
import { ReportDraftStore } from './report-draft.store';
import { ReportOutboxStore } from '../outbox/report-outbox.store';
import { ReportsStore } from '../reports.store';
import { NewReportPage } from './new-report.page';
import { PhotoPickerService } from './photo-picker.service';

describe('NewReportPage eligibility gate', () => {
  let store: ReportsStore;
  let httpMock: HttpTestingController;
  const ACTIVE_URL = apiUrl('/api/reports/my/active');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNavControllerStub()],
    });
    TestBed.inject(SessionStore).setAuthenticated(REPORTER_USER, 't');
    store = TestBed.inject(ReportsStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // The signed-in app syncs buildings/locations in the background (ReferenceStore); not what these tests check.
    httpMock.match((r) => r.url.startsWith(apiUrl('/api/reference/'))).forEach((r) => r.flush({ items: [] }));
    httpMock.verify();
  });

  const createPage = () => TestBed.runInInjectionContext(() => new NewReportPage());

  it('opens when the server allows a new report', async () => {
    const page = createPage();
    const own = page.checkEligibility();
    httpMock.expectOne(ACTIVE_URL).flush({ canSubmit: true, activeReport: null });
    await own;
    TestBed.tick();

    expect(page.unlocked()).toBe(true);
  });

  it('opens when SEEFIX cannot be asked (offline): the report is saved on the phone (plan D7)', async () => {
    const page = createPage();
    const own = page.checkEligibility();
    httpMock.expectOne(ACTIVE_URL).error(new ProgressEvent('error'), { status: 0 });
    await own;
    TestBed.tick();

    expect(store.eligibility()).toBe('error');
    expect(page.unlocked()).toBe(true);
  });

  it('stays closed while an earlier report is still waiting on this phone', async () => {
    const outbox = TestBed.inject(ReportOutboxStore);
    await outbox.ready();
    await outbox.add(REPORTER_USER.id, waitingItem(), [{ bytes: new ArrayBuffer(4), mimeType: 'image/jpeg' }]);
    const page = createPage();
    const own = page.checkEligibility();
    httpMock.expectOne(ACTIVE_URL).flush({ canSubmit: true, activeReport: null });
    await own;
    TestBed.tick();

    expect(page.gate()).toBe('unsent');
    expect(page.unlocked()).toBe(false);
  });

  it('stays closed while the server says a report is already active', async () => {
    const page = createPage();
    const own = page.checkEligibility();
    httpMock.expectOne(ACTIVE_URL).flush({
      canSubmit: false,
      activeReport: { id: 'r-5', reportNo: 'RPT-2026-000005', status: 'SUBMITTED', agentStatus: 'PENDING' },
    });
    await own;
    TestBed.tick();

    expect(page.unlocked()).toBe(false);
  });
});

describe('NewReportPage submit saves on the phone first', () => {
  const nav = navControllerStub();
  let toasts: string[];
  let alerts: { header: string; message: string }[];

  beforeEach(() => {
    toasts = [];
    alerts = [];
    const overlay = { present: async () => undefined, dismiss: async () => true, onDidDismiss: async () => ({}) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNavControllerStub(nav),
        { provide: ConfirmService, useValue: { confirm: async () => true } },
        { provide: LoadingController, useValue: { create: async () => ({ ...overlay, message: '' }) } },
        { provide: ToastController, useValue: { create: async (o: { message: string }) => (toasts.push(o.message), overlay) } },
        {
          provide: AlertController,
          useValue: { create: async (o: { header: string; message: string }) => (alerts.push(o), overlay) },
        },
      ],
    });
    TestBed.inject(SessionStore).setAuthenticated(REPORTER_USER, 't');
    (TestBed.inject(AppResumeService) as unknown as { _online: { set(v: boolean): void } })._online.set(false);
  });

  afterEach(() => delete (navigator as { storage?: unknown }).storage);

  function filledPage(): NewReportPage {
    const page = TestBed.runInInjectionContext(() => new NewReportPage());
    page.referenceState.set('unavailable');
    page.form.patchValue({ description: 'Water leak near the stairs', building: 'Old Building', floor: 'Ground Floor', roomOrArea: 'East stairs' });
    page.photos.set([
      { id: 'p1', blob: new Blob(['original-bytes'], { type: 'image/jpeg' }), fileName: 'a.jpg', mimeType: 'image/jpeg', size: 14, previewUrl: '', authenticity: { imageDigest: '8e338be649868e7c9e053212037e4bb0965ba7653e81b974bab76578bd59c80a', detectionId: 'test-id', status: 'passed', finalLabel: 'Real', aiScore: 3.33, confidence: 96.67, verifiedAt: '2026-12-05T00:00:00Z' } },
    ]);
    return page;
  }

  const floor = (id: string, buildingId = 'b1') => ({ id, buildingId, code: id, name: id, sortOrder: 0 });
  const room = (id: string, floorId: string, buildingId = 'b1') => ({
    id, buildingId, floorId, floor: floorId, roomOrArea: id,
  });
  function catalog() {
    const reference = TestBed.inject(ReferenceStore);
    vi.spyOn(reference, 'loadFloors').mockImplementation(async (buildingId) =>
      buildingId === 'b1' ? [floor('ground'), floor('second')] : [floor('first', 'b2')]);
    vi.spyOn(reference, 'loadLocations').mockImplementation(async (buildingId) =>
      buildingId === 'b1' ? [room('r1', 'ground'), room('r2', 'second')] : [room('r3', 'first', 'b2')]);
    return reference;
  }

  it('cascades by building and floor, then saves the selected room ID in the outbox', async () => {
    catalog();
    const page = filledPage();
    page.referenceState.set('ready');
    const controls = page.form.controls;
    controls.buildingId.setValue('b1');
    await vi.waitFor(() => expect(page.floors().map(item => item.id)).toEqual(['ground', 'second']));
    expect(page.floorIdValue()).toBe('');
    expect(page.floorLocations()).toEqual([]);
    controls.floorId.setValue('ground');
    expect(page.floorLocations().map(item => item.id)).toEqual(['r1']);
    controls.locationId.setValue('r1');
    controls.floorId.setValue('second');
    expect(controls.locationId.value).toBe('');
    expect(page.floorLocations().map(item => item.id)).toEqual(['r2']);
    controls.buildingId.setValue('b2');
    await vi.waitFor(() => expect(page.floors().map(item => item.id)).toEqual(['first']));
    expect(controls.floorId.value).toBe('');
    controls.floorId.setValue('first');
    controls.locationId.setValue('r3');
    await page.submit();
    expect(TestBed.inject(ReportOutboxStore).items()[0].fields).toMatchObject({
      locationId: 'r3', building: null, floor: null, roomOrArea: null,
    });
  });

  it('ignores an older building request that finishes after a newer choice', async () => {
    const reference = catalog();
    let finish!: (value: ReturnType<typeof room>[]) => void;
    vi.mocked(reference.loadLocations).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const page = filledPage();
    page.form.controls.buildingId.setValue('b1');
    page.form.controls.buildingId.setValue('b2');
    await vi.waitFor(() => expect(page.locations()[0]?.id).toBe('r3'));
    finish([room('r1', 'ground')]);
    await Promise.resolve();
    await Promise.resolve();
    expect(page.locations()[0]?.id).toBe('r3');
    expect(page.locationsLoading()).toBe(false);
  });

  it('restores a pre-upgrade draft using the selected room’s canonical floor', async () => {
    catalog();
    vi.spyOn(TestBed.inject(ReportDraftStore), 'load').mockResolvedValue({
      record: { form: { buildingId: 'b1', locationId: 'r2' }, gps: null, photos: [], savedAt: '' },
      photos: [],
    });
    const page = TestBed.runInInjectionContext(() => new NewReportPage());
    page.unlocked.set(true);
    page.ionViewWillEnter();
    await vi.waitFor(() => expect(page.draftReady()).toBe(true));
    expect(page.floorIdValue()).toBe('second');
    expect(page.locationIdValue()).toBe('r2');
  });

  it('keeps manual room text with the chosen API floor when the room is unlisted', async () => {
    catalog();
    const page = filledPage();
    page.referenceState.set('ready');
    page.form.controls.buildingId.setValue('b1');
    await vi.waitFor(() => expect(page.floors()).toHaveLength(2));
    page.form.controls.floorId.setValue('second');
    page.form.controls.roomOrArea.setValue('Side corridor');
    await page.submit();
    expect(TestBed.inject(ReportOutboxStore).items()[0].fields).toMatchObject({
      locationId: null, floor: 'second', roomOrArea: 'Side corridor',
    });
  });

  it.each([
    { floor: '', roomOrArea: 'Canteen' },
    { floor: 'Ground Floor', roomOrArea: '' },
    { floor: '   ', roomOrArea: 'Canteen' },
    { floor: 'Ground Floor', roomOrArea: '   ' },
  ])('blocks submission when either required manual value is blank (%o)', async (fields) => {
    const page = filledPage();
    page.form.patchValue(fields);
    await page.submit();
    expect(toasts).toContain('Enter both the floor and the room or area.');
    expect(TestBed.inject(ReportOutboxStore).items()).toEqual([]);
    expect(alerts).toEqual([]);
  });

  it('does not accept a room from a previously selected floor', async () => {
    catalog();
    const page = filledPage();
    page.referenceState.set('ready');
    page.form.controls.buildingId.setValue('b1');
    await vi.waitFor(() => expect(page.floors()).toHaveLength(2));
    page.form.controls.floorId.setValue('second');
    page.form.controls.locationId.setValue('r1');
    await page.submit();
    expect(toasts).toContain('Enter both the floor and the room or area.');
    expect(TestBed.inject(ReportOutboxStore).items()).toEqual([]);
  });

  it('keeps the original photo and form when replacement is cancelled', async () => {
    const page = filledPage();
    const original = page.photos()[0];
    await page.replacePhoto(original);
    expect(page.replacementId()).toBe(original.id);
    expect(page.selectionPhotos()).toEqual([]);
    expect(page.photos()).toEqual([original]);
    page.closePhotoSelection();
    expect(page.photoModal()).toBe('manage');
    expect(page.replacementId()).toBeNull();
    expect(page.photos()).toEqual([original]);
    expect(page.form.value.description).toBe('Water leak near the stairs');
  });

  it('replaces in the original slot without requiring external screening', async () => {
    const page = filledPage();
    const original = page.photos()[0];
    const release = vi.spyOn(TestBed.inject(PhotoPickerService), 'release').mockImplementation(() => undefined);
    const other = { ...original, id: 'other' };
    page.photos.set([original, other]);
    await page.replacePhoto(original);
    const replacement = { ...original, id: 'replacement', authenticity: undefined };
    page.updatePhoto(replacement);
    expect(page.photos().map(photo => photo.id)).toEqual(['replacement', 'other']);
    expect(page.photosVerified()).toBe(false);
    expect(page.acceptedCount()).toBe(2);
    expect(release).toHaveBeenCalledWith(original);
    page.updatePhoto({ ...replacement, authenticity: original.authenticity });
    expect(page.photosVerified()).toBe(true);
    page.photosCompleted();
    expect(page.photoModal()).toBe('manage');
  });

  it('blocks modal dismissal, page navigation and toolbar close while scanning', async () => {
    const page = filledPage();
    page.photoModal.set('select');
    page.scanningPhoto.set(true);
    expect(await page.canDismissPhotoModal()).toBe(false);
    expect(await page.canLeave()).toBe(false);
    page.closePhotoSelection();
    expect(page.photoModal()).toBe('select');
    page.scanningPhoto.set(false);
    expect(await page.canDismissPhotoModal()).toBe(true);
  });

  it('retains optional and flagged attachments on return to the manager', async () => {
    const page = filledPage();
    const original = page.photos()[0];
    const release = vi.spyOn(TestBed.inject(PhotoPickerService), 'release').mockImplementation(() => undefined);
    page.openPhotos();
    page.addPhoto();
    const rejected = {...original,id:'rejected',authenticity:{...original.authenticity!,status:'rejected' as const,finalLabel:'AI-generated'}};
    const pending = {...original,id:'pending',authenticity:undefined};
    const unavailable = {...original,id:'unavailable',authenticity:{...original.authenticity!,status:'unavailable' as const}};
    page.updatePhoto(rejected);
    page.updatePhoto(pending);
    page.updatePhoto(unavailable);
    expect(page.acceptedPhotos()).toEqual([original,rejected,pending,unavailable]);
    expect(page.photosVerified()).toBe(false);
    page.closePhotoSelection();
    expect(page.photoModal()).toBe('manage');
    expect(page.photos()).toEqual([original,rejected,pending,unavailable]);
    expect(page.photosVerified()).toBe(false);
    expect(page.humanReview()).toBe(true);
    expect(page.remainingSlots()).toBe(page.maxImages - 4);
    expect(release).not.toHaveBeenCalledWith(rejected);
    expect(page.form.value.description).toBe('Water leak near the stairs');
  });

  it('submits an unscreened image without inventing a verdict', async () => {
    const page = filledPage();
    page.photos.update(photos => photos.map(photo => ({ ...photo, authenticity: undefined })));
    await page.submit();
    expect(TestBed.inject(ReportOutboxStore).items()).toHaveLength(1);
    expect(TestBed.inject(ReportOutboxStore).items()[0].photos[0].authenticity).toBeUndefined();
  });

  it('explicit human review preserves original bytes and review-only intent in outbox', async()=>{
    const page=filledPage();page.photos.update(photos=>photos.map(p=>({...p,authenticity:{...p.authenticity!,status:'rejected',finalLabel:'AI-generated',aiScore:99}})));
    expect(page.photosVerified()).toBe(false);expect(page.photosReady()).toBe(true);
    await page.requestEvidenceReview();expect(page.photosVerified()).toBe(false);expect(page.photosReady()).toBe(true);
    await page.submit();const outbox=TestBed.inject(ReportOutboxStore);expect(outbox.items()).toHaveLength(1);expect(outbox.items()[0].fields.evidenceReviewRequested).toBe(true);expect(outbox.items()[0].photos[0].authenticity?.status).toBe('rejected');
    expect(await (await outbox.photo(REPORTER_USER.id,outbox.items()[0].id,0)).text()).toBe('original-bytes');
  });
  it('offline: saves the report and its original photo, says "saved on this device", never "submitted"', async () => {
    const page = filledPage();
    await page.submit();

    const outbox = TestBed.inject(ReportOutboxStore);
    expect(outbox.items()).toHaveLength(1);
    expect(outbox.items()[0]).toMatchObject({ state: 'waiting', reason: 'offline', fields: { description: 'Water leak near the stairs' } });
    const photo = await outbox.photo(REPORTER_USER.id, outbox.items()[0].id, 0);
    expect(await photo.text()).toBe('original-bytes');

    expect(alerts[0].header).toBe('Report saved on this device');
    expect(alerts[0].message).toContain('Waiting to send · No internet connection');
    expect(toasts.join(' ')).not.toMatch(/submitted/i);
    expect(nav.navigateForward).toHaveBeenCalledWith(['/reports/local', outbox.items()[0].id], { replaceUrl: true });
    TestBed.inject(HttpTestingController).expectNone(apiUrl('/api/reports'));
  });

  it('Review 4: a form that was already open cannot save a second waiting report; it keeps everything', async () => {
    const page = filledPage(); // opened while nothing was waiting
    const outbox = TestBed.inject(ReportOutboxStore);
    await outbox.add(REPORTER_USER.id, waitingItem(), [{ bytes: new ArrayBuffer(1), mimeType: 'image/jpeg' }]);

    await page.submit();

    expect(outbox.items().map((item) => item.id)).toEqual([waitingItem().id]);
    expect(toasts[0]).toContain('A report saved on this phone is still waiting to send');
    expect(page.form.value.description).toBe('Water leak near the stairs');
    expect(page.photos()).toHaveLength(1);
    expect(alerts).toEqual([]);
  });

  it('a full phone saves nothing and keeps the form as it was', async () => {
    Object.defineProperty(navigator, 'storage', {
      value: { estimate: () => Promise.resolve({ quota: 10 * 1024 * 1024, usage: 9 * 1024 * 1024 }) },
      configurable: true,
    });
    const page = filledPage();
    await page.submit();

    expect(TestBed.inject(ReportOutboxStore).items()).toEqual([]);
    expect(toasts).toContain('Not enough free space on this phone to save the report. Free up some space and try again.');
    expect(page.form.value.description).toBe('Water leak near the stairs');
    expect(page.photos()).toHaveLength(1);
    expect(page.submitting()).toBe(false);
    expect(alerts).toEqual([]);
  });

  describe('online (Review 3)', () => {
    const SIGN_URL = apiUrl('/api/uploads/sign');
    const UPLOAD_URL = 'https://api.cloudinary.com/v1_1/demo/image/upload';
    const REPORTS_URL = apiUrl('/api/reports');

    beforeEach(() => (TestBed.inject(AppResumeService) as unknown as { _online: { set(v: boolean): void } })._online.set(true));

    async function nextRequest(url: string) {
      const http = TestBed.inject(HttpTestingController);
      for (let i = 0; i < 300; i++) {
        const found = http.match(url);
        if (found.length) return found[0];
        await new Promise((resolve) => setTimeout(resolve, 2));
      }
      throw new Error(`No request to ${url}`);
    }

    async function deliver(respond: (post: Awaited<ReturnType<typeof nextRequest>>) => void) {
      (await nextRequest(SIGN_URL)).flush({ uploadUrl: UPLOAD_URL, fields: {} });
      (await nextRequest(UPLOAD_URL)).flush({ public_id: 'seefix/reports/p1' });
      respond(await nextRequest(REPORTS_URL));
    }

    afterEach(() => {
      const http = TestBed.inject(HttpTestingController);
      http.match(() => true).filter((req) => !req.cancelled).forEach((req) => req.flush({ items: [], canSubmit: true, activeReport: null }));
    });

    it('P0: saves before any network call: the eligibility endpoint is never waited on', async () => {
      const page = filledPage();
      const submitting = page.submit();
      await vi.waitFor(() => expect(TestBed.inject(ReportOutboxStore).items()).toHaveLength(1));
      TestBed.inject(HttpTestingController).expectNone(apiUrl('/api/reports/my/active'));

      await deliver((post) => post.flush({ id: 'r-30', reportNo: 'RPT-2026-000030', status: 'SUBMITTED', agentStatus: 'PENDING', createdAt: '', imageCount: 1 }, { status: 201, statusText: 'Created' }));
      await submitting;
      expect(toasts).toEqual([]); // the app announces 'received by SEEFIX' (AppComponent)
      expect(nav.navigateForward).toHaveBeenCalledWith(['/reports', 'r-30'], { replaceUrl: true });
      expect(TestBed.inject(ReportOutboxStore).items()).toEqual([]);
    });

    it('P0: an active report found at delivery keeps this one saved and says so', async () => {
      const page = filledPage();
      const submitting = page.submit();
      await deliver((post) =>
        post.flush(
          { error: { code: 'ACTIVE_REPORT_EXISTS', details: { activeReport: { id: 'r-5', reportNo: 'RPT-2026-000005', status: 'IN_PROGRESS' } } } },
          { status: 409, statusText: 'Conflict' },
        ),
      );
      await submitting;
      expect(TestBed.inject(ReportOutboxStore).items()[0]).toMatchObject({ state: 'blocked' });
      expect(alerts[0]).toMatchObject({ header: 'Saved on this device, not sent' });
      expect(alerts[0].message).toContain('RPT-2026-000005 is still in progress');
    });

    it('P1: on a slow connection the saved report is still sent, without making Submit wait', async () => {
      TestBed.inject(ConnectivityService).apiSucceeded(SLOW_REQUEST_MS + 1);
      const page = filledPage();
      await page.submit(); // returns without waiting for the send
      expect(alerts[0].header).toBe('Report saved on this device');

      await deliver((post) => post.flush({ id: 'r-31', reportNo: 'RPT-2026-000031', status: 'SUBMITTED', agentStatus: 'PENDING', createdAt: '', imageCount: 1 }));
      await vi.waitFor(() => expect(TestBed.inject(ReportOutboxStore).items()).toEqual([]));
    });
  });
});
