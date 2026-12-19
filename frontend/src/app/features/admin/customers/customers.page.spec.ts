import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testProviders } from '../../../../testing/providers';
import { AdminCustomersPage } from './customers.page';

const customer = (n: number, isActive = true) => ({
  id: `00000000-0000-0000-0000-00000000000${n}`,
  fullName: `Customer ${n}`,
  email: `c${n}@example.com`,
  phone: null,
  language: 'en',
  joinedAt: '2026-12-01T10:00:00Z',
  orderCount: n,
  isActive,
  deactivatedAt: null,
});
const page = (items: ReturnType<typeof customer>[], totalItems = items.length) => ({
  items,
  page: 1,
  pageSize: 20,
  totalItems,
  totalPages: Math.ceil(totalItems / 20),
});

describe('customers page', () => {
  function render() {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminCustomersPage);
    TestBed.tick();
    const request = () => http.expectOne((r) => r.url === '/api/v1/admin/customers');
    return { fixture, element: fixture.nativeElement as HTMLElement, request };
  }

  it('lists customers with a link to each, and says who is deactivated', async () => {
    const { fixture, element, request } = render();
    request().flush(page([customer(1), customer(2, false)]));
    await fixture.whenStable();

    const links = [...element.querySelectorAll<HTMLAnchorElement>('[data-testid=customer-link]')];
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/admin/customers/00000000-0000-0000-0000-000000000001',
      '/admin/customers/00000000-0000-0000-0000-000000000002',
    ]);
    expect(element.textContent).toContain('admin.customers.inactive');
    expect(element.textContent).not.toContain('password');
  });

  it('asks again from the first page for a search or a status', async () => {
    const { fixture, element, request } = render();
    request().flush(page([customer(1)], 45));
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('[data-page=next]')!.click();
    TestBed.tick();
    expect(request().request.params.get('page')).toBe('2');

    element.querySelectorAll<HTMLButtonElement>('app-filter-chips button')[2].click();
    TestBed.tick();
    const filtered = request();
    expect([filtered.request.params.get('status'), filtered.request.params.get('page')]).toEqual(['inactive', '1']);
    filtered.flush(page([]));
    await fixture.whenStable();
    expect(element.textContent).toContain('admin.noMatch');

    const input = element.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = ' maya ';
    input.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    TestBed.tick();
    const searched = request();
    expect(searched.request.params.get('q')).toBe('maya');
    searched.flush(page([]));
  });
});
