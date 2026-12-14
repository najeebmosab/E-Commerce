import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { User } from '../auth/auth.models';
import { LanguageCode } from '../i18n/languages';

export interface AddressInput {
  label: string;
  recipientName: string;
  phone: string;
  city: string;
  street: string;
  building: string;
  postalCode: string | null;
  notes: string | null;
  isDefault?: boolean;
}

export interface Address extends Omit<AddressInput, 'isDefault'> {
  id: number;
  isDefault: boolean;
}

export const MAX_ADDRESSES = 10;

export interface ProfileInput {
  fullName: string;
  phone: string | null;
  language: LanguageCode;
}

/** The signed-in user's own account. The server takes the user from the token. */
@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/me`;

  profile(): Observable<User> {
    return this.http.get<User>(this.url);
  }

  saveProfile(input: ProfileInput): Observable<User> {
    return this.http.put<User>(this.url, input);
  }

  changePassword(currentPassword: string, newPassword: string): Observable<unknown> {
    return this.http.post(`${this.url}/password`, { currentPassword, newPassword });
  }

  addresses(): Observable<Address[]> {
    return this.http
      .get<{ items: Address[] }>(`${this.url}/addresses`)
      .pipe(map((list) => list.items));
  }

  saveAddress(id: number | null, input: AddressInput): Observable<Address> {
    return id === null
      ? this.http.post<Address>(`${this.url}/addresses`, input)
      : this.http.put<Address>(`${this.url}/addresses/${id}`, input);
  }

  deleteAddress(id: number): Observable<unknown> {
    return this.http.delete(`${this.url}/addresses/${id}`);
  }

  setDefaultAddress(id: number): Observable<unknown> {
    return this.http.put(`${this.url}/addresses/${id}/default`, null);
  }
}
