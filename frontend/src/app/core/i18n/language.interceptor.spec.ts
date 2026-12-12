import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { API_BASE_URL } from '../api/api-base-url';
import { languageInterceptor } from './language.interceptor';
import { LanguageService } from './language.service';

describe('languageInterceptor', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([languageInterceptor])),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
  });

  const header = (url: string) => {
    TestBed.inject(HttpClient).get(url).subscribe();
    return TestBed.inject(HttpTestingController)
      .expectOne(url)
      .request.headers.get('Accept-Language');
  };

  it('sends the chosen language with every API call, also after it changes', () => {
    expect(header('/api/v1/products')).toBe('en');

    TestBed.inject(LanguageService).use('ar');

    expect(header('/api/v1/categories')).toBe('ar');
  });

  it('leaves other requests alone', () => {
    expect(header('i18n/common/en.json')).toBeNull();
  });
});
