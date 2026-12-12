import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { apiErrorInterceptor } from '../app/core/api/api-error';
import { unexpectedErrorInterceptor } from '../app/core/api/unexpected-error.interceptor';
import { authInterceptor } from '../app/core/auth/auth.interceptor';
import { AuthResult, Role } from '../app/core/auth/auth.models';
import { CatalogApi } from '../app/core/catalog/catalog.api';
import { emptyCatalog } from './catalog';

/** HTTP is faked; translation keys are rendered as they are. */
export const testProviders = [
  provideHttpClient(
    withInterceptors([authInterceptor, unexpectedErrorInterceptor, apiErrorInterceptor]),
  ),
  provideHttpClientTesting(),
  provideTranslateService(),
  { provide: CatalogApi, useValue: emptyCatalog },
];

/** What the API answers after a successful sign-in. */
export function authResult(role: Role = 'Customer', accessToken = 'access-1'): AuthResult {
  return {
    accessToken,
    accessTokenExpiresAt: new Date(Date.now() + 600_000).toISOString(),
    user: { id: 'u1', fullName: 'Maya', email: 'maya@example.com', role, language: 'en' },
  };
}
