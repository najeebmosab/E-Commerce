import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export interface FilterChoice {
  value: string;
  /** Translation key. */
  label: string;
  count?: number;
}

/** One choice out of a few, shown as pills. On a phone the row scrolls sideways. */
@Component({
  selector: 'app-filter-chips',
  imports: [TranslatePipe],
  template: `
    <div role="group" [attr.aria-label]="label() | translate">
      @for (choice of choices(); track choice.value) {
        <button
          type="button"
          [attr.aria-pressed]="choice.value === selected()"
          (click)="selected.set(choice.value)"
        >
          <span>{{ choice.label | translate }}</span>
          @if (choice.count !== undefined) {
            <small>{{ choice.count }}</small>
          }
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    div {
      display: flex;
      gap: 0.375rem;
      overflow-x: auto;
      /* Room for the focus ring, which the scrolling box would otherwise cut off. */
      padding: 0.3125rem;
      scrollbar-width: none;
    }
    button {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: 0.375rem;
      min-height: var(--target);
      padding-inline: 0.8125rem;
      border: 0;
      border-radius: var(--r-pill);
      background: transparent;
      color: var(--ink);
      box-shadow: inset 0 0 0 1.5px var(--line-strong);
      font-size: var(--fs-m);
      font-weight: var(--fw-semibold);
      white-space: nowrap;
    }
    small {
      color: var(--muted);
      font-size: 0.8125rem;
    }
    button[aria-pressed='true'] {
      background: var(--ink);
      color: var(--bg);
      box-shadow: none;
    }
    button[aria-pressed='true'] small {
      color: inherit;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterChips {
  /** Translation key naming what is being filtered. */
  readonly label = input.required<string>();
  readonly choices = input.required<readonly FilterChoice[]>();
  readonly selected = model.required<string>();
}
