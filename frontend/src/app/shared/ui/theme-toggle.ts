import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ThemeService } from '../../core/theme/theme.service';

@Component({
  selector: 'app-theme-toggle',
  imports: [TranslatePipe],
  template: `
    <button
      type="button"
      class="icon-btn"
      data-testid="theme-toggle"
      [attr.aria-label]="
        (theme.current() === 'dark' ? 'common.theme.useLight' : 'common.theme.useDark') | translate
      "
      (click)="theme.toggle()"
    >
      <i
        class="bi"
        [class.bi-sun]="theme.current() === 'dark'"
        [class.bi-moon]="theme.current() === 'light'"
        aria-hidden="true"
      ></i>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
}
