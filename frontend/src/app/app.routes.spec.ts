import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { authResult, testProviders } from '../testing/providers';
import { routes } from './app.routes';
import { Role } from './core/auth/auth.models';
import { AuthService } from './core/auth/auth.service';
import { DashboardApi } from './features/admin/overview/dashboard.api';
import { of } from 'rxjs';

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter(routes)] });
  });

  async function visit(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  function signIn(role: Role) {
    TestBed.inject(AuthService).login('maya@example.com', 'secret-password').subscribe();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/login').flush(authResult(role));
  }

  const url = () => TestBed.inject(Router).url;

  it('shows the storefront with the home page at /', async () => {
    const page = await visit('/');

    expect(page.querySelector('app-home-page')).not.toBeNull();
    expect(page.querySelector('.tabbar')).not.toBeNull();
    expect(page.querySelector('a[href="/admin"]')).toBeNull();
  });

  it('sends a guest who opens administration to sign-in, remembering the page', async () => {
    const page = await visit('/admin');

    expect(url()).toBe('/sign-in?returnUrl=%2Fadmin');
    expect(page.querySelector('app-admin-dashboard-page')).toBeNull();
  });

  it('refuses administration to a customer', async () => {
    signIn('Customer');

    const page = await visit('/admin');

    expect(url()).toBe('/unauthorized');
    expect(page.querySelector('app-admin-dashboard-page')).toBeNull();
  });

  it('opens administration for an administrator', async () => {
    // The dashboard asks the server for its figures; the answer is not what this test is about.
    TestBed.overrideProvider(DashboardApi, {
      useValue: {
        summary: () =>
          of({ grossRevenue: 0, refundedAmount: 0, netRevenue: 0, totalOrders: 0, totalCustomers: 0, ordersNeedingRefund: 0, recentOrders: [], lowStock: [], bestSellers: [] }),
        sales: () => of({ days: [], grossRevenue: 0, refundedAmount: 0, netRevenue: 0, orderCount: 0 }),
      },
    });
    signIn('Admin');

    const page = await visit('/admin');

    expect(page.querySelector('app-admin-dashboard-page')).not.toBeNull();
  });

  it('keeps the account page for signed-in users', async () => {
    await visit('/profile');

    expect(url()).toBe('/sign-in?returnUrl=%2Fprofile');
  });

  it('moves a signed-in user away from the sign-in page', async () => {
    signIn('Customer');

    await visit('/sign-in');

    expect(url()).toBe('/profile');
  });

  it('shows the not-found page for an unknown address', async () => {
    const page = await visit('/no/such/page');

    expect(page.textContent).toContain('common.notFound.title');
    // Inside the storefront layout, so the language, theme and navigation stay available.
    expect(page.querySelector('header')).not.toBeNull();
    expect(page.querySelectorAll('main')).toHaveLength(1);
  });
});
