import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testProviders } from '../../../../testing/providers';
import { LanguageMenu } from '../../../shared/ui/language-menu';
import { FoundationPage } from './foundation.page';

describe('Bootstrap and ng-bootstrap integration', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));
  afterEach(() =>
    document.querySelectorAll('ngb-modal-window, ngb-modal-backdrop').forEach((e) => e.remove()),
  );

  const find = (fixture: ComponentFixture<unknown>, selector: string) =>
    fixture.nativeElement.querySelector(selector) as HTMLElement;

  it('shows the API status once the server answers', async () => {
    const fixture = TestBed.createComponent(FoundationPage);
    await fixture.whenStable();
    expect(find(fixture, '[data-testid=api-status]').dataset['status']).toBe('checking');

    TestBed.inject(HttpTestingController).expectOne('/api/v1/health').flush({ status: 'Healthy' });
    await fixture.whenStable();

    expect(find(fixture, '[data-testid=api-status]').dataset['status']).toBe('healthy');
  });

  it('opens an ng-bootstrap dialog with an accessible name', async () => {
    const fixture = TestBed.createComponent(FoundationPage);
    await fixture.whenStable();

    find(fixture, '[data-testid=open-dialog]').click();
    await fixture.whenStable();

    const dialog = document.querySelector('ngb-modal-window')!;
    expect(dialog.getAttribute('aria-labelledby')).toBe('dialog-title');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
  });

  it('opens the language dropdown with the three languages', async () => {
    const fixture = TestBed.createComponent(LanguageMenu);
    await fixture.whenStable();

    find(fixture, '[data-testid=language-toggle]').click();
    await fixture.whenStable();

    const menu = find(fixture, '[data-testid=language-menu]');
    expect(menu.classList).toContain('show');
    expect([...menu.querySelectorAll('button')].map((b) => b.getAttribute('lang'))).toEqual([
      'en',
      'ar',
      'he',
    ]);
  });
});
