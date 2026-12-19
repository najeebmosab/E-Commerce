import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { Page } from '../../../core/orders/orders.models';
import { ActivityEntry, StoreSettings } from './settings.models';

@Injectable({ providedIn: 'root' })
export class SettingsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin`;

  get(): Observable<StoreSettings> {
    return this.http.get<StoreSettings>(`${this.base}/settings`);
  }

  /** The whole document, with the version it was edited from. */
  save(settings: StoreSettings): Observable<StoreSettings> {
    return this.http.put<StoreSettings>(`${this.base}/settings`, settings);
  }

  activity(page: number, pageSize: number): Observable<Page<ActivityEntry>> {
    return this.http.get<Page<ActivityEntry>>(`${this.base}/activity-log`, { params: { page, pageSize } });
  }
}
