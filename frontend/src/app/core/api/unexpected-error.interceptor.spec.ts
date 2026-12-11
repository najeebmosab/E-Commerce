import { HttpClient, HttpContext } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testProviders } from '../../../testing/providers';
import { ToastService } from '../notifications/toast.service';
import { SHOWS_OWN_ERRORS } from './unexpected-error.interceptor';

describe('unexpected errors', () => {
  let http: HttpClient;
  let server: HttpTestingController;
  let toasts: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, provideRouter([])] });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
    toasts = TestBed.inject(ToastService);
  });

  function fail(url: string, status: number, context?: HttpContext) {
    let received: unknown;
    http.get(url, { context }).subscribe({ error: (e: unknown) => (received = e) });
    const request = server.expectOne(url);
    if (status === 0) {
      request.error(new ProgressEvent('error'));
    } else {
      request.flush(
        { code: 'boom', traceId: 't-1', detail: 'SqlException at Server=db01' },
        { status, statusText: 'x' },
      );
    }
    return () => received;
  }

  it('tells the visitor about a server failure, without the server text', () => {
    const received = fail('/api/v1/products', 500);

    expect(toasts.toasts()).toMatchObject([
      { message: 'common.ui.failure.server', kind: 'danger', reference: 't-1' },
    ]);
    expect(JSON.stringify(toasts.toasts())).not.toContain('SqlException');
    // The caller still receives the error.
    expect(received()).toMatchObject({ status: 500, code: 'boom' });
  });

  it('tells the visitor when the server cannot be reached', () => {
    fail('/api/v1/products', 0);

    expect(toasts.toasts()).toMatchObject([{ message: 'common.ui.failure.network' }]);
  });

  it('shows one message when several requests fail the same way', () => {
    fail('/api/v1/products', 500);
    fail('/api/v1/categories', 503);

    expect(toasts.toasts()).toHaveLength(1);
  });

  it.each([400, 403, 404, 409, 429])('leaves %i to the page that asked', (status) => {
    fail('/api/v1/products', status);

    expect(toasts.toasts()).toHaveLength(0);
  });

  it('leaves the sign-in calls to their pages', () => {
    fail('/api/v1/auth/login', 500);

    expect(toasts.toasts()).toHaveLength(0);
  });

  it('stays quiet for a request that shows its own errors', () => {
    fail('/api/v1/products', 500, new HttpContext().set(SHOWS_OWN_ERRORS, true));

    expect(toasts.toasts()).toHaveLength(0);
  });
});
