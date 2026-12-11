import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { testProviders } from '../testing/providers';
import { routes } from './app.routes';

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter(routes)] });
  });

  async function visit(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  it('shows the storefront with the verification screen at /', async () => {
    const page = await visit('/');

    expect(page.querySelector('app-foundation-page')).not.toBeNull();
    expect(page.querySelector('.tabbar')).not.toBeNull();
  });

  it('shows only a notice in the administration area', async () => {
    const page = await visit('/admin');

    expect(page.querySelector('app-admin-placeholder-page')).not.toBeNull();
    expect(
      page.querySelector('app-admin-placeholder-page form, app-admin-placeholder-page input'),
    ).toBeNull();
  });

  it('shows the not-found page for an unknown address', async () => {
    const page = await visit('/no/such/page');

    expect(page.textContent).toContain('common.notFound.title');
  });
});
