import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, timeout } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import { ApiError } from './api-error';

/** healthy: API and database work. unhealthy: the API answers but cannot use the database. */
export type ApiStatus = 'healthy' | 'unhealthy' | 'unreachable';

interface HealthResponse {
  status: 'Healthy' | 'Unhealthy';
}

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  check(): Observable<ApiStatus> {
    return this.http.get<HealthResponse>(`${this.baseUrl}/health`).pipe(
      timeout(15_000),
      map((response): ApiStatus => (response.status === 'Healthy' ? 'healthy' : 'unhealthy')),
      catchError((error: unknown) =>
        of<ApiStatus>(
          error instanceof ApiError && error.status === 503 ? 'unhealthy' : 'unreachable',
        ),
      ),
    );
  }
}
