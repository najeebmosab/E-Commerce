import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  TranslateService,
  provideTranslateLoader,
  provideTranslateService,
} from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { FormatService } from './format.service';
import { LanguageService } from './language.service';
import { FeatureTranslationLoader, TRANSLATION_FEATURES } from './translation-loader';

describe('LanguageService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML =
      '<link rel="stylesheet" id="bootstrap-css" href="vendor/bootstrap-ltr.css">';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({
          loader: provideTranslateLoader(FeatureTranslationLoader),
          fallbackLang: 'en',
        }),
      ],
    });
  });

  function answer(lang: string, strings: Record<string, string> = {}): void {
    const http = TestBed.inject(HttpTestingController);
    for (const feature of TRANSLATION_FEATURES) {
      http
        .match(`i18n/${feature}/${lang}.json`)
        .forEach((request) => request.flush(feature === 'common' ? strings : {}));
    }
  }

  const stylesheets = () =>
    [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.getAttribute('href'));

  it('uses English and left-to-right by default', () => {
    const service = TestBed.inject(LanguageService);
    service.initialise().subscribe();
    answer('en');

    expect(service.current().code).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(stylesheets()).toEqual(['vendor/bootstrap-ltr.css']);
  });

  it.each(['ar', 'he'] as const)(
    'switches to %s: direction, saved choice and stylesheet',
    (code) => {
      const service = TestBed.inject(LanguageService);

      service.use(code);
      answer(code);
      answer('en');

      expect(document.documentElement.lang).toBe(code);
      expect(document.documentElement.dir).toBe('rtl');
      expect(localStorage.getItem('lang')).toBe(code);

      // The new stylesheet does not apply until loaded; then it replaces the old one.
      const next = document.querySelector<HTMLLinkElement>(
        'link[href="vendor/bootstrap-rtl.css"]',
      )!;
      expect(next.media).toBe('not all');
      next.onload!(new Event('load'));
      expect(next.media).toBe('all');
      expect(stylesheets()).toEqual(['vendor/bootstrap-rtl.css']);
    },
  );

  it('keeps only the latest choice when switching quickly', () => {
    const service = TestBed.inject(LanguageService);

    service.use('ar');
    service.use('en');
    answer('ar');
    answer('en');

    expect(stylesheets()).toEqual(['vendor/bootstrap-ltr.css']);
  });

  it('restores the saved language and ignores an unknown one', () => {
    localStorage.setItem('lang', 'he');
    expect(TestBed.inject(LanguageService).current().code).toBe('he');

    localStorage.setItem('lang', 'xx');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideTranslateService(), LanguageService] });
    expect(TestBed.inject(LanguageService).current().code).toBe('en');
  });

  it('falls back to English for a missing translation', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setFallbackLang('en');
    answer('en', { greeting: 'Hello' });

    TestBed.inject(LanguageService).use('ar');
    answer('ar');

    expect(translate.instant('greeting')).toBe('Hello');
  });

  it('formats money the same way in every language and dates per language', () => {
    const language = TestBed.inject(LanguageService);
    const format = TestBed.inject(FormatService);
    // 23:00 UTC is already the next day in Jerusalem.
    const date = new Date('2026-12-10T23:00:00Z');

    expect(format.money(1234)).toBe('₪1,234.00');
    expect(format.date(date)).toContain('11 December 2026');
    language.use('ar');
    expect(format.money(1234)).toBe('₪1,234.00');
    expect(format.date(date)).toContain('ديسمبر');
    language.use('he');
    expect(format.date(date)).toContain('בדצמבר');
  });
});
