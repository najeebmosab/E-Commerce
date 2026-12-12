import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable, catchError, of, tap, throwError } from 'rxjs';
import { ToastService } from '../notifications/toast.service';
import { readPreference, writePreference } from '../storage';
import { Direction, FALLBACK_LANGUAGE, LanguageCode, findLanguage } from './languages';

const STORAGE_KEY = 'lang';
const STYLESHEET_ID = 'bootstrap-css';

/** The current language, and everything on the page that follows from it. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly translate = inject(TranslateService);
  private readonly toasts = inject(ToastService);
  private readonly code = signal<LanguageCode>(findLanguage(readPreference(STORAGE_KEY)).code);
  private readonly noTexts = signal(false);

  readonly current = computed(() => findLanguage(this.code()));
  /** No texts could be loaded at all, so pages would show translation keys. */
  readonly unavailable = this.noTexts.asReadonly();

  /** Applies the saved language at start-up. Never fails. */
  initialise(): Observable<unknown> {
    const wanted = this.code();
    this.apply(wanted);
    this.watchFallback();
    return this.load(wanted).pipe(
      catchError(() => {
        if (wanted === FALLBACK_LANGUAGE) {
          return this.giveUp();
        }
        // Show English rather than keys. The saved choice stays for the next visit.
        return this.load(FALLBACK_LANGUAGE).pipe(
          tap(() => {
            this.apply(FALLBACK_LANGUAGE);
            this.report();
          }),
          catchError(() => this.giveUp()),
        );
      }),
    );
  }

  use(code: LanguageCode): void {
    writePreference(STORAGE_KEY, code);
    this.apply(code);
    this.load(code).subscribe({ error: () => this.goBack(code) });
  }

  /**
   * ngx-translate remembers the request for a language even when it failed, and a later request
   * would then download the files without ever storing them. Forgetting it makes the next try real.
   */
  private load(code: LanguageCode): Observable<unknown> {
    return this.translate.use(code).pipe(
      catchError((error: unknown) => {
        this.translate.resetLang(code);
        return throwError(() => error);
      }),
    );
  }

  /** The fallback language is requested by the configuration; it needs the same care. */
  private watchFallback(): void {
    const fallback = this.translate.getFallbackLang();
    if (fallback) {
      this.translate
        .setFallbackLang(fallback)
        .pipe(
          catchError(() => {
            this.translate.resetLang(fallback);
            return of(null);
          }),
        )
        .subscribe();
    }
  }

  /** A language that cannot be loaded is not switched to: the page stays in the one it shows. */
  private goBack(failed: LanguageCode): void {
    // A later choice has already replaced this one.
    if (this.code() !== failed) {
      return;
    }
    const shown = findLanguage(this.translate.getCurrentLang() ?? null).code;
    if (shown !== failed) {
      this.use(shown);
      this.report();
    }
  }

  private giveUp(): Observable<null> {
    this.noTexts.set(true);
    return of(null);
  }

  private report(): void {
    this.toasts.show('common.ui.failure.language', { kind: 'danger' });
  }

  private apply(code: LanguageCode): void {
    const language = findLanguage(code);
    this.code.set(language.code);
    const root = this.document.documentElement;
    root.lang = language.code;
    root.dir = language.direction;
    this.useStylesheet(language.direction);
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
