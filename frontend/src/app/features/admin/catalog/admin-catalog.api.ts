import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import {
  AdminBrand,
  AdminCategory,
  AdminProduct,
  AdminVariant,
  CategoryInput,
  OptionInput,
  ProductInput,
  ProductStatus,
  VariantCreate,
  VariantUpdate,
} from './admin-catalog.models';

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

  brands(): Observable<AdminBrand[]> {
    return this.http
      .get<{ items: AdminBrand[] }>(`${this.base}/brands`)
      .pipe(map((list) => list.items));
  }

  addBrand(name: string): Observable<AdminBrand> {
    return this.http.post<AdminBrand>(`${this.base}/brands`, { name });
  }

  renameBrand(brand: AdminBrand, name: string): Observable<AdminBrand> {
    return this.http.put<AdminBrand>(`${this.base}/brands/${brand.id}`, {
      name,
      rowVersion: brand.rowVersion,
    });
  }

  deleteBrand(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/brands/${id}`);
  }

  product(id: number): Observable<AdminProduct> {
    return this.http.get<AdminProduct>(`${this.base}/products/${id}`);
  }

  saveProduct(id: number | null, input: ProductInput): Observable<AdminProduct> {
    return id === null
      ? this.http.post<AdminProduct>(`${this.base}/products`, input)
      : this.http.put<AdminProduct>(`${this.base}/products/${id}`, input);
  }

  setOptions(id: number, options: OptionInput[], rowVersion: string): Observable<AdminProduct> {
    return this.http.put<AdminProduct>(`${this.base}/products/${id}/options`, {
      options,
      rowVersion,
    });
  }

  addVariant(productId: number, input: VariantCreate): Observable<AdminVariant> {
    return this.http.post<AdminVariant>(`${this.base}/products/${productId}/variants`, input);
  }

  updateVariant(
    productId: number,
    variantId: number,
    input: VariantUpdate,
  ): Observable<AdminVariant> {
    return this.http.put<AdminVariant>(
      `${this.base}/products/${productId}/variants/${variantId}`,
      input,
    );
  }

  setStatus(id: number, status: ProductStatus, rowVersion: string): Observable<AdminProduct> {
    return this.http.post<AdminProduct>(`${this.base}/products/${id}/status`, {
      status,
      rowVersion,
    });
  }
}
