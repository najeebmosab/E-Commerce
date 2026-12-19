import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NgbModal, NgbModalConfig } from '@ng-bootstrap/ng-bootstrap/modal';
import { testProviders } from '../../testing/providers';
import { AdminLayout } from './admin-layout';

describe('administration layout', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] });
    TestBed.inject(NgbModalConfig).animation = false;
  });
  afterEach(() => TestBed.inject(NgbModal).dismissAll());

  async function render() {
    const fixture = TestBed.createComponent(AdminLayout);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }
  const links = (within: ParentNode) =>
    [...within.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));

  it('links only to pages that exist', async () => {
    const page = await render();

    for (const href of links(page)) {
      expect([
        '/',
        '/admin',
        '/admin/products',
        '/admin/categories',
        '/admin/inventory',
        '/admin/orders',
        '/admin/coupons',
        '/admin/customers',
        '/admin/settings',
        '/profile',
        '#main',
      ]).toContain(href);
    }
    expect(links(page.querySelector('app-side-rail')!)).toEqual([
      '/admin',
      '/admin/products',
      '/admin/categories',
      '/admin/inventory',
      '/admin/orders',
      '/admin/coupons',
      '/admin/customers',
      '/admin/settings',
      '/',
    ]);
  });

  it('has one main area and a way back to the store', async () => {
    const page = await render();

    expect(page.querySelectorAll('main')).toHaveLength(1);
    expect(page.querySelector('[data-testid=view-store]')?.getAttribute('href')).toBe('/');
  });

  it('opens "More" with the sections that do not fit the tab bar, the account, the store, preferences and sign out', async () => {
    const page = await render();

    page.querySelector<HTMLButtonElement>('app-tab-bar [data-nav=more]')!.click();
    TestBed.tick();

    const dialog = document.querySelector('[role=dialog]')!;
    expect(dialog.getAttribute('aria-labelledby')).toBe('admin-more-title');
    expect(links(dialog)).toEqual([
      '/admin/categories',
      '/admin/coupons',
      '/admin/customers',
      '/admin/settings',
      '/profile',
      '/',
    ]);
    expect(dialog.querySelector('app-sign-out-button')).not.toBeNull();
    expect(dialog.querySelector('[data-testid=more-preferences]')).not.toBeNull();
  });
});
