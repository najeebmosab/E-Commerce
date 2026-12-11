import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { LANGUAGES } from '../../../core/i18n/languages';
import { Theme, ThemeService } from '../../../core/theme/theme.service';
import { SheetFrame } from './sheet-frame';

export const PREFERENCES_TITLE_ID = 'preferences-title';

/** Language and theme. Each choice applies at once and is remembered. */
@Component({
  selector: 'app-preferences-sheet',
  imports: [TranslatePipe, SheetFrame],
  template: `
    <app-sheet-frame title="common.preferences" [titleId]="titleId" (closed)="modal.dismiss()">
      <h3 id="preferences-language">{{ 'common.language' | translate }}</h3>
      <div class="choices" role="group" aria-labelledby="preferences-language">
        @for (option of languages; track option.code) {
          <button
            type="button"
            [attr.lang]="option.code"
            [attr.aria-pressed]="option.code === language.current().code"
            (click)="language.use(option.code)"
          >
            {{ option.name }}
          </button>
        }
      </div>
      <h3 id="preferences-theme">{{ 'common.theme.title' | translate }}</h3>
      <div class="choices" role="group" aria-labelledby="preferences-theme">
        @for (option of themes; track option) {
          <button
            type="button"
            [attr.data-theme-choice]="option"
            [attr.aria-pressed]="option === theme.current()"
            (click)="theme.use(option)"
          >
            <i
              class="bi"
              [class.bi-sun]="option === 'light'"
              [class.bi-moon]="option === 'dark'"
              aria-hidden="true"
            ></i>
            {{ 'common.theme.' + option | translate }}
          </button>
        }
      </div>
    </app-sheet-frame>
  `,
  styles: `
    h3 {
      margin: var(--space-3) 0 var(--space-2);
      font-size: var(--fs-base);
    }
    .choices {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
      gap: var(--space-2);
    }
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      min-height: var(--tap);
      border: 0;
      border-radius: var(--r-m);
      background: transparent;
      color: var(--ink);
      box-shadow: inset 0 0 0 1.5px var(--line-strong);
      font-weight: var(--fw-semibold);
    }
    button[aria-pressed='true'] {
      background: var(--brand-soft);
      color: var(--brand-text);
      box-shadow: inset 0 0 0 2px var(--brand-text);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreferencesSheet {
  readonly titleId = PREFERENCES_TITLE_ID;
  protected readonly modal = inject(NgbActiveModal);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly languages = LANGUAGES;
  protected readonly themes: readonly Theme[] = ['light', 'dark'];
}
