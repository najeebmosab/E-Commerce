import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { Adjustment, InventoryPage, Movement, MovementPage, StockFilter } from './inventory.models';

/** Stock per variant and its history. The server admits administrators only. */
@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin/inventory`;

  list(query: {
    q: string;
    filter: StockFilter;
    page: number;
    pageSize: number;
  }): Observable<InventoryPage> {
    const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ''));
    return this.http.get<InventoryPage>(this.base, { params });
  }

  adjust(variantId: number, adjustment: Adjustment): Observable<Movement> {
    return this.http.post<Movement>(`${this.base}/${variantId}/adjustments`, adjustment);
  }

  movements(variantId: number, page: number, pageSize: number): Observable<MovementPage> {
    return this.http.get<MovementPage>(`${this.base}/${variantId}/movements`, {
      params: { page, pageSize },
    });
  }
}
