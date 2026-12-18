import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { testProviders } from '../../../../testing/providers';
import { AdminOrderPage } from './order.page';

const base = {
  orderNumber: 'EC-5',
  status: 'Confirmed',
  paymentStatus: 'Paid',
  paymentMethod: 'Electronic',
  placedAt: '2026-12-01T10:00:00Z',
  paymentExpiresAt: null,
  lines: [],
  subtotal: 100,
  discount: 0,
  couponCode: null,
  deliveryFee: 30,
  total: 130,
  taxRate: 18,
  taxAmount: 19.83,
  taxIncluded: true,
  address: { recipientName: 'Maya', phone: '1', city: 'Haifa', street: 'Main', building: '4', postalCode: null, notes: null },
  attempts: [],
  timeline: [],
  canCancel: true,
  canPay: false,
  hasInvoice: true,
};
const detail = (over: object = {}) => ({
  order: base,
  customerId: 'c1',
  customerName: 'Maya',
  customerEmail: 'maya@example.com',
  attempts: [
    { id: 11, status: 'Succeeded', amount: 130, currency: 'ILS', providerTransactionId: 'T1', isApplied: true, needsRefund: false, refunded: false, createdAt: '', completedAt: '' },
    { id: 12, status: 'Succeeded', amount: 130, currency: 'ILS', providerTransactionId: 'T2', isApplied: false, needsRefund: true, refunded: false, createdAt: '', completedAt: '' },
  ],
  history: [],
  allowedStatuses: ['Processing', 'Cancelled'],
  rowVersion: 'AAA=',
  ...over,
});

describe('administration order page', () => {
  async function render(body: object) {
    TestBed.configureTestingModule({
      providers: [
        ...testProviders,
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ orderNumber: 'EC-5' })) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminOrderPage);
    TestBed.tick();
    http.expectOne('/api/v1/admin/orders/EC-5').flush(body);
    await fixture.whenStable();
    TestBed.tick();
    return { element: fixture.nativeElement as HTMLElement, http };
  }

  it('offers only the moves the server allows, and cancelling separately', async () => {
    const { element } = await render(detail());

    expect([...element.querySelectorAll('[data-move]')].map((b) => b.getAttribute('data-move'))).toEqual(['Processing']);
    expect(element.querySelector('[data-testid=admin-cancel]')).not.toBeNull();
  });

  it('offers a refund only for the charge that is flagged', async () => {
    const { element } = await render(detail());

    const attempts = element.querySelectorAll('[data-testid=admin-attempt]');
    expect(attempts).toHaveLength(2);
    expect(attempts[0].querySelector('[data-testid=record-refund]')).toBeNull();
    expect(attempts[1].querySelector('[data-testid=record-refund]')).not.toBeNull();
  });

  it('has no actions for an order that has reached its end', async () => {
    const { element } = await render(
      detail({ allowedStatuses: [], attempts: [], order: { ...base, status: 'Delivered' } }),
    );

    expect(element.querySelectorAll('[data-move]')).toHaveLength(0);
    expect(element.querySelector('[data-testid=admin-cancel]')).toBeNull();
    expect(element.textContent).toContain('admin.orders.noActions');
  });
});
