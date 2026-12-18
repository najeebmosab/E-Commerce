import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

export interface FieldError {
  code: string;
  params?: Record<string, number>;
}

/** A failed API call, described by the machine-readable code of the Problem Details response. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly traceId: string | null,
    /** For validation_failed: the problems of each field. */
    readonly fields: Record<string, FieldError[]> = {},
    /** The other members of the problem response, such as the reason a coupon was refused. */
    readonly extras: Record<string, unknown> = {},
  ) {
    super(`API error ${status} (${code})`);
    this.name = 'ApiError';
  }
}

export function toApiError(response: HttpErrorResponse): ApiError {
  if (response.status === 0) {
    return new ApiError(0, 'network_error', null);
  }
  const body = response.error as {
    code?: unknown;
    traceId?: unknown;
    errors?: Record<string, FieldError[]>;
  } | null;
  return new ApiError(
    response.status,
    typeof body?.code === 'string' ? body.code : 'unknown_error',
    typeof body?.traceId === 'string' ? body.traceId : null,
    body?.errors ?? {},
    body ?? {},
  );
}

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    catchError((error: unknown) =>
      throwError(() => (error instanceof HttpErrorResponse ? toApiError(error) : error)),
    ),
  );
