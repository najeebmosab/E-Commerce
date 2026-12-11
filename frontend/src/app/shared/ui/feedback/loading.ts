import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** A short wait, for example while a panel refreshes. Use a skeleton when a whole view is loading. */
@Component({
  selector: 'app-loading',
  imports: [TranslatePipe],
  template: `
    <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
    <span>{{ label() | translate }}</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      color: var(--muted);
    }
  `,
  host: { role: 'status' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loading {
  /** Translation key. */
  readonly label = input('common.ui.loading');
}
