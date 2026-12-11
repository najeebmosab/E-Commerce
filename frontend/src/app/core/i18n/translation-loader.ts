import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { Observable, forkJoin, map } from 'rxjs';

/** One file per feature and language: public/i18n/<feature>/<language>.json */
export const TRANSLATION_FEATURES = [
  'common',
  'errors',
  'foundation',
  'storefront',
  'admin',
  'auth',
] as const;

@Injectable()
export class FeatureTranslationLoader implements TranslateLoader {
  private readonly http = inject(HttpClient);

  getTranslation(lang: string): Observable<TranslationObject> {
    return forkJoin(
      TRANSLATION_FEATURES.map((feature) =>
        this.http.get<TranslationObject>(`i18n/${feature}/${lang}.json`),
      ),
    ).pipe(map((parts) => Object.assign({}, ...parts) as TranslationObject));
  }
}
