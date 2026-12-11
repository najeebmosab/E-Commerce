import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testProviders } from '../../../testing/providers';
import { ToastService } from '../notifications/toast.service';
import { ApiError } from './api-error';
import { ApiStatus, HealthService } from './health.service';
import { HttpClient } from '@angular/common/http';

describe('HealthService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  function check(respond: (http: HttpTestingController) => void): ApiStatus | undefined {
    let status: ApiStatus | undefined;
    TestBed.inject(HealthService)
      .check()
      .subscribe((value) => (status = value));
    respond(TestBed.inject(HttpTestingController));
    return status;
  }

  it('reports healthy', () => {
    expect(check((http) => http.expectOne('/api/v1/health').flush({ status: 'Healthy' }))).toBe(
      'healthy',
    );
  });

  it('reports unhealthy on 503', () => {
    const status = check((http) =>
      http
        .expectOne('/api/v1/health')
        .flush({ status: 'Unhealthy' }, { status: 503, statusText: 'Service Unavailable' }),
    );

    expect(status).toBe('unhealthy');
  });

  it('reports unreachable when there is no connection', () => {
    const status = check((http) =>
      http.expectOne('/api/v1/health').error(new ProgressEvent('error')),
    );

    expect(status).toBe('unreachable');
  });

  it('adds no toast: the status is the message', () => {
    check((http) => http.expectOne('/api/v1/health').error(new ProgressEvent('error')));

    expect(TestBed.inject(ToastService).toasts()).toHaveLength(0);
  });

  it('turns a Problem Details response into an ApiError', () => {
    let received: unknown;
    TestBed.inject(HttpClient)
      .get('/api/v1/anything')
      .subscribe({ error: (error: unknown) => (received = error) });

    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/anything')
      .flush({ code: 'not_found', traceId: 'abc' }, { status: 404, statusText: 'Not Found' });

    expect(received).toBeInstanceOf(ApiError);
    expect(received).toMatchObject({ status: 404, code: 'not_found', traceId: 'abc' });
  });
});
