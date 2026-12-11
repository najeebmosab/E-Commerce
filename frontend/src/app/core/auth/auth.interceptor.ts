import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { ApiError } from '../api/api-error';
import { AuthService } from './auth.service';

function withToken(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * Adds the access token to API calls. When one is refused with 401, gets a new token (once, shared
 * by everything waiting) and repeats the call once. Nothing is added to calls to other addresses.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const baseUrl = inject(API_BASE_URL);
  if (!request.url.startsWith(`${baseUrl}/`)) {
    return next(request);
  }

  // The auth endpoints work with the cookie and need the CSRF header instead of a token.
  if (request.url.startsWith(`${baseUrl}/auth/`)) {
    return next(request.clone({ setHeaders: { 'X-CSRF': '1' } }));
  }

  const auth = inject(AuthService);
  const sent = auth.accessToken();
  if (!sent) {
    return next(request);
  }

  return next(withToken(request, sent)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) {
        return throwError(() => error);
      }

      // Someone else may have refreshed while this request was on its way.
      const current = auth.accessToken();
      if (current && current !== sent) {
        return next(withToken(request, current));
      }

      return auth.refresh().pipe(
        switchMap((outcome) => {
          const token = auth.accessToken();
          if (outcome === 'ok' && token) {
            return next(withToken(request, token));
          }
          if (outcome === 'ended') {
            auth.sessionExpired();
          }
          return throwError(() => error);
        }),
      );
    }),
  );
};
