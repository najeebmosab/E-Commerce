import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { Category } from './catalog.models';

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
}
