import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { Page } from '../../../core/orders/orders.models';
import { AdminCustomer, AdminCustomerSummary, CustomerStatus } from './customers.models';

@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin/customers`;

  list(query: { q: string; status: CustomerStatus; page: number; pageSize: number }): Observable<Page<AdminCustomerSummary>> {
    const params: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
    if (query.q) {
      params['q'] = query.q;
    }
    if (query.status) {
      params['status'] = query.status;
    }
    return this.http.get<Page<AdminCustomerSummary>>(this.base, { params });
  }

  get(id: string): Observable<AdminCustomer> {
    return this.http.get<AdminCustomer>(`${this.base}/${encodeURIComponent(id)}`);
  }

  deactivate(id: string): Observable<AdminCustomer> {
    return this.http.post<AdminCustomer>(`${this.base}/${encodeURIComponent(id)}/deactivate`, null);
  }

  reactivate(id: string): Observable<AdminCustomer> {
    return this.http.post<AdminCustomer>(`${this.base}/${encodeURIComponent(id)}/reactivate`, null);
  }
}
