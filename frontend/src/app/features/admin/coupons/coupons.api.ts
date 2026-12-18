import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { Coupon, CouponInput, Page } from '../../../core/orders/orders.models';

@Injectable({ providedIn: 'root' })
export class CouponsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin/coupons`;

  list(page: number, pageSize: number): Observable<Page<Coupon>> {
    return this.http.get<Page<Coupon>>(this.base, { params: { page, pageSize } });
  }

  save(id: number | null, input: CouponInput): Observable<Coupon> {
    return id === null
      ? this.http.post<Coupon>(this.base, input)
      : this.http.put<Coupon>(`${this.base}/${id}`, input);
  }
}
