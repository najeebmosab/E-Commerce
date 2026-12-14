import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { Cart, CartItem, CartMergeResult } from './cart.models';

@Injectable({ providedIn: 'root' })
export class CartApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/cart`;

  /** Prices a guest's cart. Needs no sign-in and stores nothing. */
  preview(items: CartItem[]): Observable<Cart> {
    return this.http.post<Cart>(`${this.url}/preview`, { items });
  }

  get(): Observable<Cart> {
    return this.http.get<Cart>(this.url);
  }

  add(item: CartItem): Observable<Cart> {
    return this.http.post<Cart>(`${this.url}/items`, item);
  }

  setQuantity(variantId: number, quantity: number): Observable<Cart> {
    return this.http.put<Cart>(`${this.url}/items/${variantId}`, { quantity });
  }

  remove(variantId: number): Observable<Cart> {
    return this.http.delete<Cart>(`${this.url}/items/${variantId}`);
  }

  merge(mergeKey: string, items: CartItem[]): Observable<CartMergeResult> {
    return this.http.post<CartMergeResult>(`${this.url}/merge`, { mergeKey, items });
  }
}
