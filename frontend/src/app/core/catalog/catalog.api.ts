import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import {
  Brand,
  Category,
  ProductDetail,
  ProductPage,
  ProductQuery,
  StoreInfo,
} from './catalog.models';

/** The catalog as a visitor sees it. No sign-in is needed. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  categories(): Observable<Category[]> {
    return this.http
      .get<{ items: Category[] }>(`${this.base}/categories`)
      .pipe(map((list) => list.items));
  }

  brands(): Observable<Brand[]> {
    return this.http.get<{ items: Brand[] }>(`${this.base}/brands`).pipe(map((list) => list.items));
  }

  products(query: ProductQuery): Observable<ProductPage> {
    let params = new HttpParams();
    for (const [name, value] of Object.entries(query)) {
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item !== undefined && item !== '' && item !== false) {
          params = params.append(name, String(item));
        }
      }
    }
    return this.http.get<ProductPage>(`${this.base}/products`, { params });
  }

  product(slug: string): Observable<ProductDetail> {
    return this.http.get<ProductDetail>(`${this.base}/products/${encodeURIComponent(slug)}`);
  }

  store(): Observable<StoreInfo> {
    return this.http.get<StoreInfo>(`${this.base}/store`);
  }
}
