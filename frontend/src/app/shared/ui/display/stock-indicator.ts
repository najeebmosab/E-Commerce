import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** In stock, only a few left, or out of stock. */
@Component({
  selector: 'app-stock-indicator',
  imports: [TranslatePipe],
  template: `{{ 'common.ui.stock.' + level() | translate: { count: quantity() } }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: var(--fs-s);
      font-weight: var(--fw-semibold);
      color: var(--ok);
    }
    :host::before {
      content: '';
      flex: none;
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
      background: currentColor;
    }
    :host([data-level='low']) {
      color: var(--warn);
    }
    :host([data-level='out']) {
      color: var(--danger);
    }
  `,
  host: { '[attr.data-level]': 'level()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockIndicator {
  readonly quantity = input.required<number>();
  /** At or below this many, the number left is shown. */
  readonly lowAt = input(5);

  protected readonly level = computed(() => {
    if (this.quantity() <= 0) {
      return 'out';
    }
    return this.quantity() <= this.lowAt() ? 'low' : 'in';
  });
}
