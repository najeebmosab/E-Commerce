import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import {
  AdminOrder,
  AdminOrderQuery,
  AdminOrderSummary,
  Invoice,
  Page,
} from '../../../core/orders/orders.models';

/** Orders for administrators. Every state change names the version it was decided on. */
@Injectable({ providedIn: 'root' })
export class AdminOrdersApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin/orders`;

  list(query: AdminOrderQuery): Observable<Page<AdminOrderSummary>> {
    const params: Record<string, string | number | boolean> = {
      page: query.page,
      pageSize: query.pageSize,
    };
    if (query.q) {
      params['q'] = query.q;
    }
    if (query.status) {
      params['status'] = query.status;
    }
    if (query.paymentStatus) {
      params['paymentStatus'] = query.paymentStatus;
    }
    if (query.customerId) {
      params['customerId'] = query.customerId;
    }
    if (query.needsRefund) {
      params['needsRefund'] = true;
    }
    return this.http.get<Page<AdminOrderSummary>>(this.base, { params });
  }

  get(orderNumber: string): Observable<AdminOrder> {
    return this.http.get<AdminOrder>(`${this.base}/${encodeURIComponent(orderNumber)}`);
  }

  setStatus(
    orderNumber: string,
    status: string,
    reason: string | null,
    rowVersion: string,
  ): Observable<AdminOrder> {
    return this.http.post<AdminOrder>(`${this.base}/${encodeURIComponent(orderNumber)}/status`, {
      status,
      reason,
      rowVersion,
    });
  }

  cancel(orderNumber: string, reason: string | null, rowVersion: string): Observable<AdminOrder> {
    return this.http.post<AdminOrder>(`${this.base}/${encodeURIComponent(orderNumber)}/cancel`, {
      reason,
      rowVersion,
    });
  }

  refund(orderNumber: string, paymentAttemptId: number, note: string): Observable<AdminOrder> {
    return this.http.post<AdminOrder>(`${this.base}/${encodeURIComponent(orderNumber)}/refunds`, {
      paymentAttemptId,
      note,
    });
  }

  invoice(orderNumber: string): Observable<Invoice> {
    return this.http.get<Invoice>(`${this.base}/${encodeURIComponent(orderNumber)}/invoice`);
  }
}
