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
import { LanguageService } from './core/i18n/language.service';
import { FALLBACK_LANGUAGE } from './core/i18n/languages';
import { TranslatedTitleStrategy } from './core/i18n/translated-title-strategy';
import { FeatureTranslationLoader } from './core/i18n/translation-loader';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    provideHttpClient(withInterceptors([apiErrorInterceptor])),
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
  ],
};
