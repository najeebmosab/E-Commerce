import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, distinctUntilChanged, map, merge, of } from 'rxjs';

const APP_NAME = 'Tessel';

/** Route titles are translation keys; the tab title follows the language. */
@Injectable()
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);
  private subscription?: Subscription;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot);
    this.subscription?.unsubscribe();
    if (!key) {
      this.title.setTitle(APP_NAME);
      return;
    }
    // Texts can also arrive for the current language after the page opened (the gallery's own),
    // which is a translation change and not a language change.
    this.subscription = merge(
      of(null),
      this.translate.onLangChange,
      this.translate.onTranslationChange,
      this.translate.onFallbackLangChange,
    )
      .pipe(
        map(() => this.translate.instant(key) as string),
        distinctUntilChanged(),
      )
      // A missing text comes back as the key, which is never shown to a visitor.
      .subscribe((text) => this.title.setTitle(text === key ? APP_NAME : `${text} · ${APP_NAME}`));
  }
}
