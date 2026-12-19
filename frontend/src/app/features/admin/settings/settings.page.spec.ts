import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { testProviders } from '../../../../testing/providers';
import { actionKey, detailsText, KNOWN_ACTIONS, targetKey } from './activity-log';
import adminEn from '../../../../../public/i18n/admin/en.json';
import { AdminSettingsPage } from './settings.page';
import { StoreSettings } from './settings.models';

const settings = (over: Partial<StoreSettings> = {}): StoreSettings => ({
  storeName: 'Tessel',
  contactEmail: 'shop@example.com',
  contactPhone: '+972 3 000 0000',
  address: '1 Main Street',
  lowStockThreshold: 5,
  deliveryFee: 30,
  freeDeliveryThreshold: 300,
  taxRate: 18,
  notifyOrderConfirmed: true,
  notifyOrderShipped: true,
  notifyOrderDelivered: true,
  notifyOrderCancelled: true,
  rowVersion: 'AAAAAAAAB9E=',
  ...over,
});

describe('settings page', () => {
  function render(section: string | null = null) {
    TestBed.configureTestingModule({
      providers: [
        ...testProviders,
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(section ? { section } : {})) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminSettingsPage);
    TestBed.tick();
    return { fixture, http, element: fixture.nativeElement as HTMLElement };
  }
  const input = (element: HTMLElement, id: string) => element.querySelector<HTMLInputElement>(`#${id}`)!;
  const type = (el: HTMLInputElement, value: string) => {
    el.value = value;
    el.dispatchEvent(new Event('input'));
  };

  async function loaded(over: Partial<StoreSettings> = {}) {
    const page = render();
    page.http.expectOne('/api/v1/admin/settings').flush(settings(over));
    await page.fixture.whenStable();
    return page;
  }

  it('fills the form from the stored settings, an empty threshold meaning no free delivery', async () => {
    const { element } = await loaded({ freeDeliveryThreshold: null });

    expect(input(element, 'store-name').value).toBe('Tessel');
    expect(input(element, 'delivery-fee').value).toBe('30');
    expect(input(element, 'free-delivery').value).toBe('');
    expect(input(element, 'tax-rate').value).toBe('18');
    expect(element.querySelectorAll<HTMLInputElement>('input[role=switch]:checked')).toHaveLength(4);
  });

  it('saves nothing while a field is invalid', async () => {
    const { fixture, http, element } = await loaded();
    type(input(element, 'tax-rate'), '101');
    type(input(element, 'delivery-fee'), '-1');
    type(input(element, 'low-stock'), '5.5');
    type(input(element, 'contact-email'), 'nope');

    element.querySelector<HTMLButtonElement>('[data-testid=save-settings]')!.click();
    await fixture.whenStable();

    http.expectNone('/api/v1/admin/settings');
    expect(element.querySelectorAll('app-field-error').length).toBeGreaterThanOrEqual(4);
  });

  it('sends the whole document with the version it was edited from, then shows the new version', async () => {
    const { fixture, http, element } = await loaded();
    type(input(element, 'delivery-fee'), '12.5');
    type(input(element, 'free-delivery'), '');
    element.querySelector<HTMLInputElement>('#notify-shipped')!.click();

    element.querySelector<HTMLButtonElement>('[data-testid=save-settings]')!.click();
    await fixture.whenStable();

    const put = http.expectOne('/api/v1/admin/settings');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(
      settings({ deliveryFee: 12.5, freeDeliveryThreshold: null, notifyOrderShipped: false }),
    );
    put.flush(settings({ deliveryFee: 12.5, freeDeliveryThreshold: null, notifyOrderShipped: false, rowVersion: 'AAAAAAAAB9I=' }));
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('[data-testid=save-settings]')!.click();
    await fixture.whenStable();
    expect(http.expectOne('/api/v1/admin/settings').request.body.rowVersion).toBe('AAAAAAAAB9I=');
  });

  it('shows the field the server refused, and the conflict with a way to reload', async () => {
    const { fixture, http, element } = await loaded();
    element.querySelector<HTMLButtonElement>('[data-testid=save-settings]')!.click();
    await fixture.whenStable();
    http.expectOne('/api/v1/admin/settings').flush(
      { code: 'validation_failed', errors: { taxRate: [{ code: 'out_of_range' }] } },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();
    expect(element.querySelector('#tax-rate')!.getAttribute('aria-invalid')).toBe('true');

    type(input(element, 'tax-rate'), '17');
    element.querySelector<HTMLButtonElement>('[data-testid=save-settings]')!.click();
    await fixture.whenStable();
    http.expectOne('/api/v1/admin/settings').flush({ code: 'concurrency_conflict' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(element.querySelector('[data-testid=settings-conflict]')).not.toBeNull();

    element.querySelector<HTMLButtonElement>('[data-testid=settings-conflict] button')!.click();
    TestBed.tick();
    http.expectOne('/api/v1/admin/settings').flush(settings({ storeName: 'Changed by someone' }));
    await fixture.whenStable();
    expect(input(element, 'store-name').value).toBe('Changed by someone');
  });

  it('shows the read-only activity log in its own section', async () => {
    const { fixture, http, element } = render('activity');
    http.expectNone('/api/v1/admin/settings');
    const request = http.expectOne((r) => r.url === '/api/v1/admin/activity-log');
    request.flush({
      items: [
        { id: 2, actorName: 'Dana', actorType: 'Admin', action: 'settings.updated', targetType: 'StoreSettings', targetId: '1', details: { changes: { taxRate: { from: 18, to: 17 } } }, createdAt: '2026-12-19T10:00:00Z' },
        { id: 1, actorName: null, actorType: 'System', action: 'future.thing', targetType: 'Widget', targetId: '9', details: null, createdAt: '2026-12-19T09:00:00Z' },
      ],
      page: 1,
      pageSize: 20,
      totalItems: 2,
      totalPages: 1,
    });
    await fixture.whenStable();

    const text = element.textContent!;
    expect(text).toContain('admin.activity.actions.settings_updated');
    expect(text).toContain('taxRate');
    expect(text).toContain('future.thing');
    expect(text).toContain('Dana');
    expect(text).toContain('admin.activity.system');
    expect(element.querySelector('form')).toBeNull();
  });
});

describe('activity texts', () => {
  const dig = (path: string[]) => path.reduce<unknown>((node, key) => (node as Record<string, unknown>)?.[key], adminEn);

  it('has words for every action the application writes, and none for an unknown code', () => {
    for (const action of KNOWN_ACTIONS) {
      expect(dig(actionKey(action)!.split('.')), action).toEqual(expect.any(String));
    }
    expect(actionKey('something.new')).toBeNull();
    expect(targetKey('Widget')).toBeNull();
    expect(dig(targetKey('User')!.split('.'))).toEqual(expect.any(String));
  });

  it('summarises details without showing nested data', () => {
    expect(detailsText(null)).toBe('');
    expect(detailsText({ changes: { taxRate: {}, deliveryFee: {} } })).toBe('taxRate, deliveryFee');
    expect(detailsText({ from: 'Confirmed', to: 'Processing', nested: { a: 1 } })).toBe('from: Confirmed · to: Processing');
  });
});
