import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { apiErrorInterceptor } from '../app/core/api/api-error';

/** HTTP is faked; translation keys are rendered as they are. */
export const testProviders = [
  provideHttpClient(withInterceptors([apiErrorInterceptor])),
  provideHttpClientTesting(),
  provideTranslateService(),
];
