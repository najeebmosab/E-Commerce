import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  TranslateService,
  provideTranslateLoader,
  provideTranslateService,
} from '@ngx-translate/core';
import { LanguageService } from './language.service';
import { FeatureTranslationLoader, TRANSLATION_FEATURES } from './translation-loader';

/** VR-001: what happens when translation files do not arrive. */
describe('loading translations that fail', () => {
  beforeEach(() => {
    vi.useFakeTimers();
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

  afterEach(() => vi.useRealTimers());

  /** Answers every waiting file of a language, and any retries, until none is asked for. */
  function serve(lang: string, broken: readonly string[] = []): number {
    const http = TestBed.inject(HttpTestingController);
    let asked = 0;
    for (let round = 0; round < 5; round++) {
      for (const feature of TRANSLATION_FEATURES) {
        for (const request of http.match(`i18n/${feature}/${lang}.json`)) {
          asked++;
          if (broken.includes(feature)) {
            request.error(new ProgressEvent('error'));
          } else {
            request.flush(feature === 'common' ? { greeting: `hello-${lang}` } : {});
          }
        }
      }
      vi.advanceTimersByTime(2000);
    }
    return asked;
  }

  const greeting = () => TestBed.inject(TranslateService).instant('greeting') as string;

  it('asks again for a single file that was lost, and only for that one', () => {
    const service = TestBed.inject(LanguageService);
    service.initialise().subscribe();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('i18n/auth/en.json').error(new ProgressEvent('error'));
    vi.advanceTimersByTime(400);

    expect(serve('en')).toBe(TRANSLATION_FEATURES.length);
    expect(greeting()).toBe('hello-en');
    expect(service.unavailable()).toBe(false);
  });

  it('says it has no texts, and can load them on a later try', () => {
    const service = TestBed.inject(LanguageService);
    service.initialise().subscribe();
    serve('en', ['auth']);
    expect(service.unavailable()).toBe(true);

    // The defect: the failed request was remembered, so the texts were never stored again.
    service.use('en');
    serve('en');
    expect(greeting()).toBe('hello-en');
  });

  it('shows English when the saved language cannot be loaded, and keeps the saved choice', () => {
    localStorage.setItem('lang', 'ar');
    const service = TestBed.inject(LanguageService);
    service.initialise().subscribe();
    serve('ar', ['common']);
    serve('en');

    expect(service.current().code).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(greeting()).toBe('hello-en');
    expect(localStorage.getItem('lang')).toBe('ar');
  });

  it('stays in the current language when a switch fails, and can switch afterwards', () => {
    const service = TestBed.inject(LanguageService);
    service.initialise().subscribe();
    serve('en');

    service.use('he');
    serve('he', ['common']);
    expect(service.current().code).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(localStorage.getItem('lang')).toBe('en');
    expect(greeting()).toBe('hello-en');

    service.use('he');
    serve('he');
    expect(service.current().code).toBe('he');
    expect(greeting()).toBe('hello-he');
  });

  it('can switch to English later when only English failed at start-up', () => {
    localStorage.setItem('lang', 'ar');
    const service = TestBed.inject(LanguageService);
    service.initialise().subscribe();
    serve('en', ['common']);
    serve('ar');
    expect(greeting()).toBe('hello-ar');

    service.use('en');
    serve('en');
    expect(greeting()).toBe('hello-en');
  });
});
