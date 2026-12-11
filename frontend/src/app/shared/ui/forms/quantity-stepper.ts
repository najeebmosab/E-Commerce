import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * A small whole number changed one step at a time. Works with `formControl` and `ngModel`. Minus and
 * plus switch off at the limits.
 */
@Component({
  selector: 'app-quantity-stepper',
  imports: [TranslatePipe],
  template: `
    <div class="stepper" role="group" [attr.aria-label]="label() | translate">
      <button
        type="button"
        data-step="down"
        [disabled]="disabled() || value() <= min()"
        [attr.aria-label]="'common.ui.decrease' | translate"
        (click)="step(-1)"
      >
        <i class="bi bi-dash-lg" aria-hidden="true"></i>
      </button>
      <output aria-live="polite" dir="ltr">{{ value() }}</output>
      <button
        type="button"
        data-step="up"
        [disabled]="disabled() || value() >= max()"
        [attr.aria-label]="'common.ui.increase' | translate"
        (click)="step(1)"
      >
        <i class="bi bi-plus-lg" aria-hidden="true"></i>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .stepper {
      display: inline-flex;
      align-items: center;
      height: var(--tap);
      border-radius: var(--r-pill);
      box-shadow: inset 0 0 0 1.5px var(--line-strong);
    }
    button {
      display: grid;
      place-items: center;
      width: var(--target);
      height: var(--tap);
      border: 0;
      border-radius: var(--r-pill);
      background: transparent;
      color: var(--ink);
    }
    button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    output {
      min-width: 1.75rem;
      text-align: center;
      font-weight: var(--fw-bold);
    }
  `,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => QuantityStepper), multi: true },
  ],
  host: { '(focusout)': 'touched()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuantityStepper implements ControlValueAccessor {
  readonly min = input(1);
  readonly max = input(99);
  /** Translation key; name the thing being counted when there are several on a page. */
  readonly label = input('common.ui.quantity');

  protected readonly value = signal(1);
  protected readonly disabled = signal(false);
  private changed: (value: number) => void = () => undefined;
  protected touched: () => void = () => undefined;

  protected step(by: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), this.value() + by));
    if (next !== this.value()) {
      this.value.set(next);
      this.changed(next);
    }
  }

  writeValue(value: number | null): void {
    this.value.set(value ?? this.min());
  }

  registerOnChange(fn: (value: number) => void): void {
    this.changed = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }
}
