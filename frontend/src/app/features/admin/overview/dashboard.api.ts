import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { DashboardSummary, SalesPeriod, SalesSeries } from './dashboard.models';

/** The two dashboard calls: the summary, and the daily series, so the chart can load on its own. */
@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin/dashboard`;

  summary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(this.base);
  }

  sales(days: SalesPeriod): Observable<SalesSeries> {
    return this.http.get<SalesSeries>(`${this.base}/sales`, { params: { days } });
  }
}
