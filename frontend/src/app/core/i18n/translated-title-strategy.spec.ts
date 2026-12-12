import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { TranslatedTitleStrategy } from './translated-title-strategy';

/** VR-002: the tab title. */
describe('TranslatedTitleStrategy', () => {
  let translate: TranslateService;
  let strategy: TitleStrategy;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: TitleStrategy, useClass: TranslatedTitleStrategy },
      ],
    });
    translate = TestBed.inject(TranslateService);
    strategy = TestBed.inject(TitleStrategy);
  });

  const title = () => TestBed.inject(Title).getTitle();
  const open = (key: string) => {
    vi.spyOn(strategy, 'buildTitle').mockReturnValue(key);
    strategy.updateTitle({} as RouterStateSnapshot);
  };

  it('never shows a key, and fills in texts that arrive after the page opened', () => {
    translate.use('en');
    open('gallery.pageTitle');
    expect(title()).toBe('Tessel');

    translate.setTranslation('en', { gallery: { pageTitle: 'Component gallery' } }, true);
    expect(title()).toBe('Component gallery · Tessel');
  });

  it('follows the language', () => {
    translate.setTranslation('en', { page: 'Sign in' });
    translate.setTranslation('he', { page: 'כניסה' });
    translate.use('en');
    open('page');
    expect(title()).toBe('Sign in · Tessel');

    translate.use('he');
    expect(title()).toBe('כניסה · Tessel');
  });

  it('forgets the previous page', () => {
    translate.setTranslation('en', { first: 'First', second: 'Second' });
    translate.use('en');
    open('first');
    open('second');
    translate.setTranslation('en', { first: 'Changed' }, true);
    expect(title()).toBe('Second · Tessel');
  });
});
