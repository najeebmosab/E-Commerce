import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { AdminCategory, CategoryInput } from './admin-catalog.models';

/** Catalog management. The server admits administrators only. */
@Injectable({ providedIn: 'root' })
export class AdminCatalogApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/admin`;

  categories(): Observable<AdminCategory[]> {
    return this.http
      .get<{ items: AdminCategory[] }>(`${this.base}/categories`)
      .pipe(map((list) => list.items));
  }

  saveCategory(id: number | null, input: CategoryInput): Observable<AdminCategory> {
    return id === null
      ? this.http.post<AdminCategory>(`${this.base}/categories`, input)
      : this.http.put<AdminCategory>(`${this.base}/categories/${id}`, input);
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }
}
