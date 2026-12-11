import { HttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authResult, testProviders } from '../../../testing/providers';
import { AuthService } from './auth.service';

const REFRESH = '/api/v1/auth/refresh';
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  const tick = () => new Promise((resolve) => setTimeout(resolve));
  const bearer = (request: TestRequest) => request.request.headers.get('Authorization');

  function signIn() {
    auth.login('maya@example.com', 'secret-password').subscribe();
    http.expectOne('/api/v1/auth/login').flush(authResult());
  }

  it('adds the token to API calls', () => {
    signIn();
    client.get('/api/v1/me').subscribe();

    const request = http.expectOne('/api/v1/me');

    expect(bearer(request)).toBe('Bearer access-1');
    request.flush({});
  });

  it('adds nothing to calls to other addresses', () => {
    signIn();
    client.get('i18n/common/en.json').subscribe();
    client.get('https://elsewhere.example/api/v1/me').subscribe();

    for (const url of ['i18n/common/en.json', 'https://elsewhere.example/api/v1/me']) {
      const request = http.expectOne(url);
      expect(bearer(request)).toBeNull();
      request.flush({});
    }
  });

  it('refreshes once for several refused calls and repeats each with the new token', async () => {
    signIn();
    const results = Promise.all([
      firstValueFrom(client.get('/api/v1/me')),
      firstValueFrom(client.get('/api/v1/orders')),
    ]);
    http.expectOne('/api/v1/me').flush(null, unauthorized);
    http.expectOne('/api/v1/orders').flush(null, unauthorized);
    await tick();

    http.expectOne(REFRESH).flush(authResult('Customer', 'access-2'));
    await tick();

    for (const url of ['/api/v1/me', '/api/v1/orders']) {
      const retried = http.expectOne(url);
      expect(bearer(retried)).toBe('Bearer access-2');
      retried.flush({ url });
    }
    expect(await results).toEqual([{ url: '/api/v1/me' }, { url: '/api/v1/orders' }]);
  });

  it('retries only once', async () => {
    signIn();
    const result = firstValueFrom(client.get('/api/v1/me'));
    http.expectOne('/api/v1/me').flush(null, unauthorized);
    await tick();
    http.expectOne(REFRESH).flush(authResult('Customer', 'access-2'));
    await tick();

    http.expectOne('/api/v1/me').flush(null, unauthorized);

    await expect(result).rejects.toMatchObject({ status: 401 });
  });

  it('ends the session when it cannot be refreshed', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    signIn();
    const result = firstValueFrom(client.get('/api/v1/me'));
    http.expectOne('/api/v1/me').flush(null, unauthorized);
    await tick();

    http.expectOne(REFRESH).flush({ code: 'session_expired' }, unauthorized);

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(auth.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalled();
  });

  it('leaves other errors alone', async () => {
    signIn();
    const result = firstValueFrom(client.get('/api/v1/admin/x'));

    http.expectOne('/api/v1/admin/x').flush({ code: 'forbidden' }, { status: 403, statusText: '' });

    await expect(result).rejects.toMatchObject({ status: 403, code: 'forbidden' });
    expect(auth.signedIn()).toBe(true);
  });
});
