import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { Observable, forkJoin, map, retry, timeout, timer } from 'rxjs';

/** One file per feature and language: public/i18n/<feature>/<language>.json */
export const TRANSLATION_FEATURES = ['common', 'storefront', 'admin', 'auth'] as const;

/** A file that fails is asked for again this many times, waiting a little longer each time. */
export const TRANSLATION_RETRIES = 2;
export const TRANSLATION_RETRY_MS = 400;
const TRANSLATION_TIMEOUT_MS = 15_000;

@Injectable()
export class FeatureTranslationLoader implements TranslateLoader {
  private readonly http = inject(HttpClient);

  getTranslation(lang: string): Observable<TranslationObject> {
    // Retried one by one: a single lost file must not throw away the others.
    return forkJoin(
      TRANSLATION_FEATURES.map((feature) =>
        this.http.get<TranslationObject>(`i18n/${feature}/${lang}.json`).pipe(
          timeout(TRANSLATION_TIMEOUT_MS),
          retry({
            count: TRANSLATION_RETRIES,
            delay: (_, attempt) => timer(attempt * TRANSLATION_RETRY_MS),
          }),
        ),
      ),
    ).pipe(map((parts) => Object.assign({}, ...parts) as TranslationObject));
  }
}
