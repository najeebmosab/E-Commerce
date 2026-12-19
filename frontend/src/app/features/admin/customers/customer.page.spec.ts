import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { testProviders } from '../../../../testing/providers';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminCustomerPage } from './customer.page';
import { AdminCustomer } from './customers.models';

const ID = '00000000-0000-0000-0000-000000000001';
const detail = (isActive: boolean, orderCount = 12): AdminCustomer => ({
  customer: {
    id: ID,
    fullName: 'Maya Cohen',
    email: 'maya@example.com',
    phone: '+972 50 000 0000',
    language: 'he',
    joinedAt: '2026-12-01T10:00:00Z',
    orderCount,
    isActive,
    deactivatedAt: isActive ? null : '2026-12-19T10:00:00Z',
  },
  recentOrders: [
    {
      orderNumber: 'ORD-1001',
      customerName: 'Maya Cohen',
      customerEmail: 'maya@example.com',
      status: 'Confirmed',
      paymentStatus: 'Pending',
      paymentMethod: 'CashOnDelivery',
      placedAt: '2026-12-19T08:00:00Z',
      total: 100,
      needsRefund: false,
    },
  ],
});

describe('customer page', () => {
  function render(confirm: boolean) {
    const asked: unknown[] = [];
    TestBed.configureTestingModule({
      providers: [
        ...testProviders,
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ customerId: ID })) } },
        {
          provide: DialogService,
          useValue: {
            confirm: (options: unknown) => {
              asked.push(options);
              return Promise.resolve(confirm);
            },
          },
        },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminCustomerPage);
    TestBed.tick();
    return { fixture, http, asked, element: fixture.nativeElement as HTMLElement };
  }

  it('shows the contact details, the latest orders and a link to all of them, never a credential', async () => {
    const { fixture, http, element } = render(true);
    http.expectOne(`/api/v1/admin/customers/${ID}`).flush(detail(true));
    await fixture.whenStable();

    expect(element.querySelector('[data-testid=customer-email]')!.textContent).toBe('maya@example.com');
    expect(element.querySelector('[data-testid=customer-order-count]')!.textContent).toBe('12');
    expect(element.querySelector('[data-testid=all-orders]')!.getAttribute('href')).toBe(`/admin/orders?customerId=${ID}`);
    expect(element.querySelectorAll('app-data-list a[href="/admin/orders/ORD-1001"]').length).toBeGreaterThan(0);
    expect(element.textContent!.toLowerCase()).not.toContain('password');
  });

  it('asks first, naming the consequences, and then deactivates', async () => {
    const { fixture, http, asked, element } = render(true);
    http.expectOne(`/api/v1/admin/customers/${ID}`).flush(detail(true));
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('[data-action=deactivate]')!.click();
    await fixture.whenStable();

    expect(asked).toEqual([
      expect.objectContaining({ message: 'admin.customers.deactivateMessage', destructive: true, params: { name: 'Maya Cohen' } }),
    ]);
    const post = http.expectOne(`/api/v1/admin/customers/${ID}/deactivate`);
    expect(post.request.method).toBe('POST');
    post.flush(detail(false));
    await fixture.whenStable();
    expect(element.querySelector('[data-testid=customer-state]')!.textContent).toContain('admin.customers.inactive');
    expect(element.querySelector('[data-action=reactivate]')).not.toBeNull();
    expect(element.querySelector('[data-action=deactivate]')).toBeNull();
  });

  it('does nothing when the administrator backs out', async () => {
    const { fixture, http, element } = render(false);
    http.expectOne(`/api/v1/admin/customers/${ID}`).flush(detail(true));
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('[data-action=deactivate]')!.click();
    await fixture.whenStable();

    http.expectNone(`/api/v1/admin/customers/${ID}/deactivate`);
  });

  it('says so when the customer does not exist', async () => {
    const { fixture, http, element } = render(true);
    http.expectOne(`/api/v1/admin/customers/${ID}`).flush({ code: 'not_found' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(element.querySelector('[data-testid=customer-missing]')).not.toBeNull();
  });
});
