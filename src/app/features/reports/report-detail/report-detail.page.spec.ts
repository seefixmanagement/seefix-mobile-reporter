import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AlertController, ModalController } from '@ionic/angular';
import { SuccessScreenService } from '../../../shared/services/success-screen.service';
import { REPORT_4_DETAIL } from '../../../testing/fixtures/reports.fixture';
import { provideNavControllerStub } from '../../../testing/test-helpers';
import { toReportDetail } from '../report.mapper';
import { ReportDetailPage } from './report-detail.page';

describe('ReportDetailPage cancellation footer', () => {
  function create() {
    TestBed.configureTestingModule({
      imports: [ReportDetailPage],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideNavControllerStub(),
        { provide: ModalController, useValue: { create: vi.fn() } },
        { provide: AlertController, useValue: { create: vi.fn() } },
        { provide: SuccessScreenService, useValue: { show: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(ReportDetailPage);
    const report = toReportDetail(REPORT_4_DETAIL);
    fixture.componentRef.setInput('id', report.id);
    return { fixture, page: fixture.componentInstance, report, root: fixture.nativeElement as HTMLElement };
  }

  it('shows the regular outline danger button and hint in the footer, not in the scrolling status card', () => {
    const { fixture, page, report, root } = create();
    page.detail.set({ ...report, status: 'PENDING_REVIEW', canCancel: true });
    const cancel = vi.spyOn(page, 'cancelReport').mockResolvedValue(undefined);
    fixture.detectChanges();
    const footer = root.querySelector('ion-footer.cancel-footer');
    const button = footer?.querySelector<HTMLElement>('ion-button.regular');
    expect(footer?.querySelector('.cancel-hint')?.textContent).toContain('You can cancel this report until the Maintenance Team reviews it.');
    expect(button?.getAttribute('fill')).toBe('outline');
    expect(button?.getAttribute('color')).toBe('danger');
    expect(button?.textContent).toContain('Cancel report');
    expect(root.querySelector('ion-content')?.textContent).not.toContain('Cancel report');
    button?.click();
    expect(cancel).toHaveBeenCalledTimes(1);
    page.cancelling.set(true);
    fixture.detectChanges();
    expect((button as HTMLElement & { disabled: boolean }).disabled).toBe(true);
  });

  it('does not show a footer before loading or after cancellation eligibility ends', () => {
    const { fixture, page, report, root } = create();
    fixture.detectChanges();
    expect(root.querySelector('ion-footer.cancel-footer')).toBeNull();
    page.detail.set({ ...report, status: 'PENDING_REVIEW', canCancel: true });
    fixture.detectChanges();
    expect(root.querySelector('ion-footer.cancel-footer')).not.toBeNull();
    for (const status of ['IN_PROGRESS', 'CANCELLED'] as const) {
      page.detail.set({ ...report, status, canCancel: false });
      fixture.detectChanges();
      expect(root.querySelector('ion-footer.cancel-footer')).toBeNull();
    }
  });
});
