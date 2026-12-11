import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** Shows something that is filtering the list, and removes it. */
@Component({
  selector: 'app-filter-tag',
  imports: [TranslatePipe],
  template: `
    <button
      type="button"
      [attr.aria-label]="'common.ui.removeFilter' | translate: { name: label() | translate }"
      (click)="removed.emit()"
    >
      <span>{{ label() | translate }}</span>
      <i class="bi bi-x-lg" aria-hidden="true"></i>
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-height: var(--target);
      padding-inline: 0.875rem 0.625rem;
      border: 0;
      border-radius: var(--r-pill);
      background: var(--brand-soft);
      color: var(--brand-text);
      font-size: var(--fs-m);
      font-weight: var(--fw-semibold);
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterTag {
  /** Translation key, or the text itself. */
  readonly label = input.required<string>();
  readonly removed = output<void>();
}
