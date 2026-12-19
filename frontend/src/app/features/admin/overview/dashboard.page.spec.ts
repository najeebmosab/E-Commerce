import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testProviders } from '../../../../testing/providers';
import { AdminDashboardPage } from './dashboard.page';
import { DashboardSummary, SalesSeries } from './dashboard.models';

const order = (number: string, needsRefund = false) => ({
  orderNumber: number,
  customerName: 'Maya',
  customerEmail: 'maya@example.com',
  status: 'Confirmed',
  paymentStatus: 'Paid',
  paymentMethod: 'Electronic',
  placedAt: '2026-12-19T08:00:00Z',
  total: 130,
  needsRefund,
});

const summary = (over: Partial<DashboardSummary> = {}): DashboardSummary => ({
  grossRevenue: 660,
  refundedAmount: 180,
  netRevenue: 480,
  totalOrders: 5,
  totalCustomers: 9,
  ordersNeedingRefund: 1,
  recentOrders: [order('ORD-1002', true), order('ORD-1001')] as DashboardSummary['recentOrders'],
  lowStock: [{ variantId: 4, productName: 'Lamp', options: 'Rust', sku: 'L-1', quantity: 0, isActive: true }],
  bestSellers: [{ productId: 1, name: 'Desk lamp', unitsSold: 3 }],
  ...over,
});

const series = (days = 7): SalesSeries => ({
  days: Array.from({ length: days }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    grossRevenue: 10,
    refundedAmount: 0,
    netRevenue: 10,
    orderCount: 1,
  })),
  grossRevenue: days * 10,
  refundedAmount: 0,
  netRevenue: days * 10,
  orderCount: days,
});

describe('dashboard page', () => {
  function render() {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminDashboardPage);
    TestBed.tick();
    const element = fixture.nativeElement as HTMLElement;
    const answer = async (body: DashboardSummary, sales: SalesSeries) => {
      http.expectOne('/api/v1/admin/dashboard').flush(body);
      http.expectOne((r) => r.url === '/api/v1/admin/dashboard/sales').flush(sales);
      await fixture.whenStable();
    };
    return { fixture, element, http, answer };
  }

  it('shows the totals as the server computed them, with the refund alert first', async () => {
    const { element, answer } = await render();
    expect(element.querySelector('app-skeleton')).not.toBeNull();

    await answer(summary(), series());

    const text = (id: string) => element.querySelector(`[data-testid=${id}]`)!.textContent!.replace(/\s+/g, ' ');
    expect(text('kpi-net')).toContain('₪480.00');
    expect(text('kpi-gross')).toContain('₪660.00');
    expect(text('kpi-refunded')).toContain('₪180.00');
    expect(text('kpi-orders')).toContain('5');
    expect(text('kpi-customers')).toContain('9');
    const alert = element.querySelector('[data-testid=refund-alert]')!;
    expect(alert.querySelector('a')!.getAttribute('href')).toBe('/admin/orders?needsRefund=true');
    expect(element.querySelector('.kpis')!.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect([...element.querySelectorAll('[data-testid=best-sellers] li')]).toHaveLength(1);
    expect(element.querySelector('[data-testid=low-stock]')!.textContent).toContain('Lamp');
    expect(element.querySelectorAll('[data-testid=chart-bars], rect')).toHaveLength(7);
  });

  it('asks the server for 30 days when that period is chosen', async () => {
    const { fixture, element, http, answer } = await render();
    await answer(summary({ ordersNeedingRefund: 0 }), series(7));
    expect(element.querySelector('[data-testid=refund-alert]')).toBeNull();

    element.querySelectorAll<HTMLButtonElement>('app-filter-chips button')[1].click();
    TestBed.tick();
    const request = http.expectOne((r) => r.url === '/api/v1/admin/dashboard/sales');
    expect(request.request.params.get('days')).toBe('30');
    request.flush(series(30));
    await fixture.whenStable();

    expect(element.querySelectorAll('rect')).toHaveLength(30);
    expect(element.querySelector('[data-testid=period-totals]')!.textContent).toContain('₪300.00');
  });

  it('says there are no sales yet instead of drawing zeros', async () => {
    const { element, answer } = await render();

    await answer(
      summary({ grossRevenue: 0, refundedAmount: 0, netRevenue: 0, totalOrders: 0, totalCustomers: 0, ordersNeedingRefund: 0, recentOrders: [], lowStock: [], bestSellers: [] }),
      series(7),
    );

    expect(element.querySelector('app-empty-state')!.textContent).toContain('admin.dashboard.noSales');
    expect(element.querySelector('svg')).toBeNull();
    expect(element.querySelector('[data-testid=low-stock-empty]')).not.toBeNull();
    expect(element.querySelector('[data-testid=best-empty]')).not.toBeNull();
  });

  it('offers to try the summary again after a failure', async () => {
    const { fixture, element, http, answer } = await render();
    http.expectOne('/api/v1/admin/dashboard').flush(null, { status: 500, statusText: 'Error' });
    http.expectOne((r) => r.url === '/api/v1/admin/dashboard/sales').flush(series());
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('app-error-state button')!.click();
    TestBed.tick();
    http.expectOne('/api/v1/admin/dashboard').flush(summary());
    await fixture.whenStable();

    expect(element.querySelector('[data-testid=kpi-net]')).not.toBeNull();
    void answer;
  });
});
