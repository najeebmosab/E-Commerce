import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService, TranslationObject } from '@ngx-translate/core';
import { map, startWith, switchMap } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { GalleryBasics } from './gallery-basics';
import { GalleryDisplay } from './gallery-display';
import { GalleryFeedback } from './gallery-feedback';
import { GalleryForms } from './gallery-forms';
import { GalleryOverlays } from './gallery-overlays';
import { GalleryShells } from './gallery-shells';

/**
 * Every shared component and its states, at /dev/gallery in the development build only. Language and
 * theme are switched with the controls in the header.
 */
@Component({
  selector: 'app-gallery-page',
  imports: [
    TranslatePipe,
    GalleryBasics,
    GalleryDisplay,
    GalleryFeedback,
    GalleryForms,
    GalleryOverlays,
    GalleryShells,
  ],
  template: `
    @if (ready()) {
      <h1 class="page-title" data-testid="gallery-title">{{ 'gallery.pageTitle' | translate }}</h1>
      <p>{{ 'gallery.intro' | translate }}</p>
      <app-gallery-basics />
      <app-gallery-forms />
      <app-gallery-feedback />
      <app-gallery-display />
      <app-gallery-overlays />
      <app-gallery-shells />
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryPage {
  protected readonly ready = signal(false);

  constructor() {
    const http = inject(HttpClient);
    const translate = inject(TranslateService);
    const language = inject(LanguageService);

    // The gallery's texts are not part of the application's, so they are added when it is open.
    translate.onLangChange
      .pipe(
        map((event) => event.lang),
        startWith(language.current().code),
        switchMap((lang) =>
          http
            .get<TranslationObject>(`i18n/gallery/${lang}.json`)
            .pipe(map((texts) => ({ lang, texts }))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ lang, texts }) => {
        translate.setTranslation(lang, texts, true);
        this.ready.set(true);
      });
  }
}
