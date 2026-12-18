import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { testProviders } from '../../../../testing/providers';
import { PayPage } from './pay.page';

const order = (over: object = {}) => ({
  orderNumber: 'EC-9',
  status: 'PendingPayment',
  paymentStatus: 'Pending',
  paymentMethod: 'Electronic',
  canPay: true,
  attempts: [{ number: 1, status: 'Initiated', amount: 230, createdAt: '', completedAt: null }],
  ...over,
});
const session = { sessionReference: 'SIM-1', amount: 230, currency: 'ILS', expiresAt: '2030-01-01T00:00:00Z' };

describe('sandbox payment page', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  async function render() {
    TestBed.configureTestingModule({
      providers: [
        ...testProviders,
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ orderNumber: 'EC-9' })) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PayPage);
    TestBed.tick();
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      TestBed.tick();
      await fixture.whenStable();
    };
    http.expectOne('/api/v1/orders/EC-9').flush(order());
    const start = http.expectOne('/api/v1/orders/EC-9/payment-attempts');
    start.flush(session, { status: 201, statusText: 'Created' });
    await settle();
    return { element, http, settle, startKey: start.request.headers.get('Idempotency-Key') };
  }

  it('says plainly that it is a simulator and offers every scenario, with no card field', async () => {
    const { element } = await render();

    expect(element.querySelector('[data-testid=sandbox-banner]')).not.toBeNull();
    expect(
      [...element.querySelectorAll('[data-scenario]')].map((b) => b.getAttribute('data-scenario')),
    ).toEqual(['success', 'failure', 'delayed_success', 'duplicate_notification', 'duplicate_charge', 'timeout']);
    expect(element.querySelector('input')).toBeNull();
    expect(element.querySelector('[data-testid=pay-amount]')?.textContent).toContain('₪230.00');
  });

  it('is paid only when the server says so, after asking for the result', async () => {
    const { element, http, settle } = await render();

    element.querySelector<HTMLButtonElement>('[data-scenario=success]')!.click();
    const simulate = http.expectOne('/api/v1/sim-gateway/sessions/SIM-1/complete');
    expect(simulate.request.body).toEqual({ scenario: 'success' });
    simulate.flush({ scenario: 'success', notificationDelaySeconds: 0 }, { status: 202, statusText: 'Accepted' });
    await settle();
    expect(element.querySelector('[data-testid=pay-waiting]')).not.toBeNull();

    await vi.advanceTimersByTimeAsync(2000);
    http.expectOne('/api/v1/orders/EC-9').flush(order());
    await settle();
    expect(element.querySelector('[data-testid=pay-waiting]')).not.toBeNull();

    await vi.advanceTimersByTimeAsync(2000);
    http.expectOne('/api/v1/orders/EC-9').flush(order({ status: 'Confirmed', paymentStatus: 'Paid', canPay: false }));
    await settle();
    expect(element.querySelector('[data-testid=paid-view-order]')).not.toBeNull();
  });

  it('offers a new payment after a failure, with a new key', async () => {
    const { element, http, settle, startKey } = await render();

    element.querySelector<HTMLButtonElement>('[data-scenario=failure]')!.click();
    http.expectOne('/api/v1/sim-gateway/sessions/SIM-1/complete').flush({ scenario: 'failure', notificationDelaySeconds: 0 }, { status: 202, statusText: 'Accepted' });
    await settle();
    await vi.advanceTimersByTimeAsync(2000);
    http.expectOne('/api/v1/orders/EC-9').flush(
      order({ attempts: [{ number: 1, status: 'Failed', amount: 230, createdAt: '', completedAt: '' }] }),
    );
    await settle();

    element.querySelector<HTMLButtonElement>('[data-testid=try-again]')!.click();
    const again = http.expectOne('/api/v1/orders/EC-9/payment-attempts');
    expect(again.request.headers.get('Idempotency-Key')).not.toBe(startKey);
    again.flush({ ...session, sessionReference: 'SIM-2' }, { status: 201, statusText: 'Created' });
    await settle();
    expect(element.querySelectorAll('[data-scenario]')).toHaveLength(6);
  });

  it('gives up waiting after an interrupted flow without calling the order paid', async () => {
    const { element, http, settle } = await render();

    element.querySelector<HTMLButtonElement>('[data-scenario=timeout]')!.click();
    http.expectOne('/api/v1/sim-gateway/sessions/SIM-1/complete').flush({ scenario: 'timeout', notificationDelaySeconds: null }, { status: 202, statusText: 'Accepted' });
    await settle();
    for (let round = 0; round < 4; round++) {
      await vi.advanceTimersByTimeAsync(2000);
      http.expectOne('/api/v1/orders/EC-9').flush(order());
      await settle();
    }

    expect(element.querySelector('[data-testid=keep-waiting]')).not.toBeNull();
    expect(element.querySelector('[data-testid=paid-view-order]')).toBeNull();
  });
});
