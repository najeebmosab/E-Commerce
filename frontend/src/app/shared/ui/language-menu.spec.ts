import { TestBed } from '@angular/core/testing';
import { testProviders } from '../../../testing/providers';
import { LanguageMenu } from './language-menu';

describe('language menu', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('opens a dropdown with the three languages', async () => {
    const fixture = TestBed.createComponent(LanguageMenu);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLElement>('[data-testid=language-toggle]')!.click();
    await fixture.whenStable();

    const menu = element.querySelector('[data-testid=language-menu]')!;
    expect(menu.classList).toContain('show');
    expect([...menu.querySelectorAll('button')].map((b) => b.getAttribute('lang'))).toEqual([
      'en',
      'ar',
      'he',
    ]);
  });
});
