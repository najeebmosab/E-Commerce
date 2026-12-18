import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import {
  Invoice,
  Order,
  OrderSummary,
  Page,
  PaymentSession,
  PlaceOrderInput,
  Quote,
  Scenario,
  SimulateAccepted,
} from './orders.models';

/** The signed-in customer's checkout, orders and payments. The server takes the customer from the token. */
@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  quote(couponCode: string | null): Observable<Quote> {
    return this.http.post<Quote>(`${this.base}/checkout/quote`, { couponCode });
  }

  /** The same key with the same body returns the order already placed (BR-CHK idempotency). */
  place(input: PlaceOrderInput, idempotencyKey: string): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders`, input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  list(page: number, pageSize: number): Observable<Page<OrderSummary>> {
    return this.http.get<Page<OrderSummary>>(`${this.base}/orders`, { params: { page, pageSize } });
  }

  get(orderNumber: string): Observable<Order> {
    return this.http.get<Order>(`${this.base}/orders/${encodeURIComponent(orderNumber)}`);
  }

  cancel(orderNumber: string): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${encodeURIComponent(orderNumber)}/cancel`, null);
  }

  invoice(orderNumber: string): Observable<Invoice> {
    return this.http.get<Invoice>(`${this.base}/orders/${encodeURIComponent(orderNumber)}/invoice`);
  }

  startPayment(orderNumber: string, idempotencyKey: string): Observable<PaymentSession> {
    return this.http.post<PaymentSession>(
      `${this.base}/orders/${encodeURIComponent(orderNumber)}/payment-attempts`,
      null,
      { headers: { 'Idempotency-Key': idempotencyKey } },
    );
  }

  /** The sandbox's "customer pressed a button" step. The result still arrives as a signed notification. */
  simulate(sessionReference: string, scenario: Scenario): Observable<SimulateAccepted> {
    return this.http.post<SimulateAccepted>(
      `${this.base}/sim-gateway/sessions/${encodeURIComponent(sessionReference)}/complete`,
      { scenario },
    );
  }
}

