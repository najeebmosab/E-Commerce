import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { readPreference, writePreference } from '../storage';
import { Direction, LanguageCode, findLanguage } from './languages';

const STORAGE_KEY = 'lang';
const STYLESHEET_ID = 'bootstrap-css';

/** The current language, and everything on the page that follows from it. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly translate = inject(TranslateService);
  private readonly code = signal<LanguageCode>(findLanguage(readPreference(STORAGE_KEY)).code);

  readonly current = computed(() => findLanguage(this.code()));

  /** Applies the saved language at start-up. */
  initialise(): Observable<unknown> {
    return this.apply(this.code());
  }

  use(code: LanguageCode): void {
    writePreference(STORAGE_KEY, code);
    this.apply(code).subscribe();
  }

  private apply(code: LanguageCode): Observable<unknown> {
    const language = findLanguage(code);
    this.code.set(language.code);
    const root = this.document.documentElement;
    root.lang = language.code;
    root.dir = language.direction;
    this.useStylesheet(language.direction);
    return this.translate.use(language.code);
  }

  /**
   * Bootstrap has one stylesheet per direction and only one may apply. The new one is loaded without
   * applying, then takes over, so the page is never unstyled in between.
   */
  private useStylesheet(direction: Direction): void {
    const href = `vendor/bootstrap-${direction}.css`;
    const links = this.document.querySelectorAll<HTMLLinkElement>(`link[data-bootstrap]`);
    const current = this.document.getElementById(STYLESHEET_ID) as HTMLLinkElement | null;
    // Drop any switch that is still loading: the latest choice wins.
    links.forEach((link) => link !== current && link.remove());
    if (!current || current.getAttribute('href') === href) {
      return;
    }

    const next = this.document.createElement('link');
    next.rel = 'stylesheet';
    next.href = href;
    next.media = 'not all';
    next.dataset['bootstrap'] = direction;
    next.onload = () => {
      next.media = 'all';
      this.document.getElementById(STYLESHEET_ID)?.remove();
      next.id = STYLESHEET_ID;
    };
    current.after(next);
  }
}
