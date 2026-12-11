import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { ToastService } from '../notifications/toast.service';
import { API_BASE_URL } from './api-base-url';
import { ApiError } from './api-error';

/** Set on a request whose caller shows the failure itself. */
export const SHOWS_OWN_ERRORS = new HttpContextToken<boolean>(() => false);

/**
 * Tells the visitor when the server fails or cannot be reached. Everything else (a refused form, a
 * missing record) is for the caller to explain, and so are the sign-in calls, whose pages already
 * show their own message. Only our own words are shown, never the server's.
 */
export const unexpectedErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const baseUrl = inject(API_BASE_URL);
  if (
    !request.url.startsWith(`${baseUrl}/`) ||
    request.url.startsWith(`${baseUrl}/auth/`) ||
    request.context.get(SHOWS_OWN_ERRORS)
  ) {
    return next(request);
  }

  const toasts = inject(ToastService);
  return next(request).pipe(
    tap({
      error: (error: unknown) => {
        if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
          toasts.show(
            error.status === 0 ? 'common.ui.failure.network' : 'common.ui.failure.server',
            { kind: 'danger', reference: error.traceId },
          );
        }
      },
    }),
  );
};
