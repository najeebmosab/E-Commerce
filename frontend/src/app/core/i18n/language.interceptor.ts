import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL } from '../api/api-base-url';
import { LanguageService } from './language.service';

/**
 * Tells the API which language to write catalog text in. The browser's own header follows the browser,
 * not the language chosen in the application.
 */
export const languageInterceptor: HttpInterceptorFn = (request, next) => {
  // Checked first: the translation files are requested while the language service is being built.
  if (!request.url.startsWith(`${inject(API_BASE_URL)}/`)) {
    return next(request);
  }
  const language = inject(LanguageService).current().code;
  return next(request.clone({ setHeaders: { 'Accept-Language': language } }));
};
