import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { TitleStrategy, provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { routes } from './app.routes';
import { apiErrorInterceptor } from './core/api/api-error';
import { unexpectedErrorInterceptor } from './core/api/unexpected-error.interceptor';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { LanguageService } from './core/i18n/language.service';
import { languageInterceptor } from './core/i18n/language.interceptor';
import { FALLBACK_LANGUAGE } from './core/i18n/languages';
import { TranslatedTitleStrategy } from './core/i18n/translated-title-strategy';
import { FeatureTranslationLoader } from './core/i18n/translation-loader';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    // Responses pass back through these from last to first.
    provideHttpClient(
      withInterceptors([
        authInterceptor,
        languageInterceptor,
        unexpectedErrorInterceptor,
        apiErrorInterceptor,
      ]),
    ),
    provideTranslateService({
      loader: provideTranslateLoader(FeatureTranslationLoader),
      fallbackLang: FALLBACK_LANGUAGE,
    }),
    { provide: TitleStrategy, useClass: TranslatedTitleStrategy },
    // Load the texts before the first render. If that fails the application still starts.
    provideAppInitializer(() =>
      firstValueFrom(
        inject(LanguageService)
          .initialise()
          .pipe(catchError(() => of(null))),
      ),
    ),
    // Restore the session before the guards run. Without one the visitor is simply a guest.
    provideAppInitializer(() => firstValueFrom(inject(AuthService).refresh())),
  ],
};
