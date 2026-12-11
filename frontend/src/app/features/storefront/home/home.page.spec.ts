import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authResult, testProviders } from '../../../../testing/providers';
import { AuthService } from '../../../core/auth/auth.service';
import { HomePage } from './home.page';

describe('home page', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] }),
  );

  async function render() {
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    return {
      page,
      links: [...page.querySelectorAll('a')].map((a) => a.getAttribute('href')),
    };
  }

  it('offers a guest an account, and nothing that does not exist yet', async () => {
    const { page, links } = await render();

    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(links).toEqual(['/register', '/sign-in']);
    expect(page.querySelector('input, [type=search]')).toBeNull();
  });

  it('sends a signed-in visitor to their account', async () => {
    TestBed.inject(AuthService).login('maya@example.com', 'secret-password').subscribe();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/login').flush(authResult());

    const { links } = await render();

    expect(links).toEqual(['/profile']);
  });
});
