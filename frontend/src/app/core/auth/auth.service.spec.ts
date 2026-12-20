import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authResult, testProviders } from '../../../testing/providers';
import { AuthService } from './auth.service';

const REFRESH = '/api/v1/auth/refresh';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** The request is sent once the cross-tab lock is granted, which is asynchronous. */
  async function expectRequest(url: string) {
    await new Promise((resolve) => setTimeout(resolve));
    return http.expectOne(url);
  }

  function signIn(role: 'Admin' | 'Customer' = 'Customer') {
    auth.login('maya@example.com', 'secret-password').subscribe();
    http.expectOne('/api/v1/auth/login').flush(authResult(role));
  }

  it('starts signed out', () => {
    expect(auth.signedIn()).toBe(false);
    expect(auth.accessToken()).toBeNull();
  });

  it('does not ask the server to restore a session in a browser that never signed in', async () => {
    await expect(firstValueFrom(auth.restore())).resolves.toBe('ended');

    http.expectNone(REFRESH);
  });

  it('restores through the cookie once this browser has signed in, and forgets the hint when the session ends', async () => {
    signIn();
    expect(localStorage.getItem('session-hint')).toBe('1');
    expect(localStorage.getItem('session-hint')).not.toContain('access-1');

    const restored = firstValueFrom(auth.restore());
    (await expectRequest(REFRESH)).flush(authResult('Customer'));
    await expect(restored).resolves.toBe('ok');

    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.sessionExpired();
    expect(localStorage.getItem('session-hint')).toBeNull();
  });

  it('holds the user and token after sign-in, sending the CSRF header', () => {
    auth.login('maya@example.com', 'secret-password').subscribe();
    const request = http.expectOne('/api/v1/auth/login');
    expect(request.request.headers.get('X-CSRF')).toBe('1');
    expect(request.request.headers.has('Authorization')).toBe(false);

    request.flush(authResult('Admin'));

    expect(auth.signedIn()).toBe(true);
    expect(auth.isAdmin()).toBe(true);
    expect(auth.accessToken()).toBe('access-1');
  });

  it('never writes a token or the user to browser storage', () => {
    signIn();

    const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });

    expect(stored).not.toContain('access-1');
    expect(stored).not.toContain('maya@example.com');
    expect(document.cookie).not.toContain('access-1');
  });

  it('shares one refresh between everyone who asks at the same time', async () => {
    const first = firstValueFrom(auth.refresh());
    const second = firstValueFrom(auth.refresh());

    (await expectRequest(REFRESH)).flush(authResult());

    expect(await first).toBe('ok');
    expect(await second).toBe('ok');
    expect(auth.signedIn()).toBe(true);
  });

  it('reports that there is no session when the server says 401', async () => {
    const outcome = firstValueFrom(auth.refresh());

    (await expectRequest(REFRESH)).flush(
      { code: 'session_expired' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(await outcome).toBe('ended');
    expect(auth.signedIn()).toBe(false);
  });

  it('does not treat a server outage as being signed out', async () => {
    signIn();
    const outcome = firstValueFrom(auth.refresh());

    (await expectRequest(REFRESH)).flush(null, { status: 503, statusText: 'Unavailable' });

    expect(await outcome).toBe('failed');
    expect(auth.signedIn()).toBe(true);
  });

  it('retries once when another request has just rotated the cookie', async () => {
    const outcome = firstValueFrom(auth.refresh());
    (await expectRequest(REFRESH)).flush(
      { code: 'refresh_superseded' },
      { status: 409, statusText: 'Conflict' },
    );
    await new Promise((resolve) => setTimeout(resolve, 600));

    http.expectOne(REFRESH).flush(authResult('Customer', 'access-2'));

    expect(await outcome).toBe('ok');
    expect(auth.accessToken()).toBe('access-2');
  });

  it('forgets everything on sign-out', async () => {
    signIn();
    const done = auth.logout();
    (await expectRequest('/api/v1/auth/logout')).flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await done;

    expect(auth.signedIn()).toBe(false);
    expect(auth.accessToken()).toBeNull();
  });

  it('stays signed in when the server could not end the session', async () => {
    signIn();
    const done = auth.logout();
    (await expectRequest('/api/v1/auth/logout')).error(new ProgressEvent('error'));

    await expect(done).rejects.toThrow();
    expect(auth.signedIn()).toBe(true);
  });

  it('remembers that the session could not be restored until the server answers', async () => {
    const first = firstValueFrom(auth.refresh());
    (await expectRequest(REFRESH)).flush(null, { status: 503, statusText: 'Unavailable' });
    await first;
    expect(auth.unreachable()).toBe(true);

    const second = firstValueFrom(auth.refresh());
    (await expectRequest(REFRESH)).flush(null, { status: 401, statusText: 'Unauthorized' });
    await second;

    expect(auth.unreachable()).toBe(false);
  });

  it('moves to the other account when another tab signs in with it', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    signIn();
    const otherTab = new BroadcastChannel('auth');

    otherTab.postMessage('signed-in:u2');
    await new Promise((resolve) => setTimeout(resolve, 50));
    const other = authResult('Admin', 'access-2');
    (await expectRequest(REFRESH)).flush({ ...other, user: { ...other.user, id: 'u2' } });
    await new Promise((resolve) => setTimeout(resolve));
    otherTab.close();

    expect(auth.user()?.id).toBe('u2');
    expect(auth.accessToken()).toBe('access-2');
    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('does nothing when another tab signs in with the same account', async () => {
    signIn();
    const otherTab = new BroadcastChannel('auth');

    otherTab.postMessage('signed-in:u1');
    await new Promise((resolve) => setTimeout(resolve, 50));
    otherTab.close();

    http.expectNone(REFRESH);
    expect(auth.accessToken()).toBe('access-1');
  });

  it('sends the user to sign-in, remembering the page, when the session expires', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    signIn();

    auth.sessionExpired();
    auth.sessionExpired();

    expect(auth.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/sign-in'], {
      queryParams: { returnUrl: '/', reason: 'expired' },
    });
  });
});
