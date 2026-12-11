import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NgbModal, NgbModalConfig } from '@ng-bootstrap/ng-bootstrap/modal';
import { testProviders } from '../../../../testing/providers';
import { LanguageService } from '../../../core/i18n/language.service';
import { ThemeService } from '../../../core/theme/theme.service';
import { Confirmation } from './confirm-dialog';
import { DialogService } from './dialog.service';
import { SheetFrame } from './sheet-frame';

@Component({
  imports: [SheetFrame],
  template: `
    <app-sheet-frame title="form.title" titleId="form-title" (closed)="closes = closes + 1">
      <p>body</p>
      <button sheetActions type="button">save</button>
    </app-sheet-frame>
  `,
})
class FrameHost {
  closes = 0;
}

const REMOVE: Confirmation = {
  title: 'remove.title',
  message: 'remove.message',
  confirmLabel: 'remove.confirm',
  destructive: true,
};

describe('overlays', () => {
  let dialogs: DialogService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [...testProviders, provideRouter([{ path: '**', children: [] }])],
    });
    // Without animation, so that a dialog is gone as soon as it is closed.
    TestBed.inject(NgbModalConfig).animation = false;
    dialogs = TestBed.inject(DialogService);
  });
  afterEach(() => {
    TestBed.inject(NgbModal).dismissAll();
    localStorage.clear();
  });

  const dialog = () => document.querySelector<HTMLElement>('[role=dialog]');
  const settle = () => new Promise((done) => setTimeout(done));

  it('gives a frame a titled heading, a named close button and its actions', async () => {
    const fixture = TestBed.createComponent(FrameHost);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('[aria-label="common.close"]')!.click();

    expect(element.querySelector('#form-title')?.textContent).toBe('form.title');
    expect(element.querySelector('.actions button')?.textContent).toBe('save');
    expect(fixture.componentInstance.closes).toBe(1);
  });

  it('opens a confirmation that is named by its title, with the safe choice first', async () => {
    void dialogs.confirm(REMOVE);
    TestBed.tick();
    await settle();

    const open = dialog()!;
    expect(open.classList).toContain('sheet-window');
    expect(open.getAttribute('aria-labelledby')).toBe('confirm-title');
    expect(open.querySelector('#confirm-title')?.textContent).toBe('remove.title');
    expect(open.querySelector('[data-choice=confirm]')?.classList).toContain('btn-danger');
    expect(document.activeElement?.getAttribute('data-choice')).toBe('cancel');
  });

  it.each([
    ['confirm', true],
    ['cancel', false],
  ])('resolves a confirmation when "%s" is chosen', async (choice, expected) => {
    const answer = dialogs.confirm(REMOVE);
    TestBed.tick();

    dialog()!.querySelector<HTMLButtonElement>(`[data-choice=${choice}]`)!.click();

    await expect(answer).resolves.toBe(expected);
    expect(dialog()).toBeNull();
  });

  it('treats closing the confirmation as "no"', async () => {
    const answer = dialogs.confirm(REMOVE);
    TestBed.tick();

    dialog()!.querySelector<HTMLButtonElement>('[aria-label="common.close"]')!.click();

    await expect(answer).resolves.toBe(false);
  });

  it('closes what is open when the visitor goes to another page', async () => {
    const answer = dialogs.confirm(REMOVE);
    TestBed.tick();

    await TestBed.inject(Router).navigateByUrl('/elsewhere');

    await expect(answer).resolves.toBe(false);
    expect(dialog()).toBeNull();
  });

  it('changes language and theme from the preferences sheet and shows the current ones', async () => {
    const language = TestBed.inject(LanguageService);
    const theme = TestBed.inject(ThemeService);
    theme.use('light');
    dialogs.openPreferences();
    TestBed.tick();
    const pressed = () =>
      [...dialog()!.querySelectorAll('[aria-pressed=true]')].map((b) => b.textContent!.trim());
    expect(pressed()).toEqual(['English', 'common.theme.light']);

    dialog()!.querySelector<HTMLButtonElement>('[lang=he]')!.click();
    dialog()!.querySelector<HTMLButtonElement>('[data-theme-choice=dark]')!.click();
    TestBed.tick();

    expect(language.current().code).toBe('he');
    expect(theme.current()).toBe('dark');
    expect(document.documentElement.dir).toBe('rtl');
    expect(pressed()).toEqual(['עברית', 'common.theme.dark']);
    language.use('en');
  });
});
