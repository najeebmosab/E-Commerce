import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap/dropdown';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/i18n/language.service';
import { LANGUAGES } from '../../core/i18n/languages';

@Component({
  selector: 'app-language-menu',
  imports: [NgbDropdownModule, TranslatePipe],
  template: `
    <div ngbDropdown placement="bottom-end">
      <button
        type="button"
        class="icon-btn"
        ngbDropdownToggle
        data-testid="language-toggle"
        [attr.aria-label]="
          language.current().code.toUpperCase() +
          ', ' +
          ('common.language' | translate) +
          ': ' +
          language.current().name
        "
      >
        <i class="bi bi-globe2" aria-hidden="true"></i>
        <span class="code" aria-hidden="true">{{ language.current().code }}</span>
      </button>
      <div ngbDropdownMenu data-testid="language-menu">
        @for (option of languages; track option.code) {
          <button
            type="button"
            ngbDropdownItem
            [attr.lang]="option.code"
            [attr.aria-current]="option.code === language.current().code ? 'true' : null"
            [class.active]="option.code === language.current().code"
            (click)="language.use(option.code)"
          >
            {{ option.name }}
            @if (option.code === language.current().code) {
              <i class="bi bi-check-lg" aria-hidden="true"></i>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .code {
      font-size: 0.8125rem;
      font-weight: 700;
      text-transform: uppercase;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageMenu {
  protected readonly language = inject(LanguageService);
  protected readonly languages = LANGUAGES;
}
