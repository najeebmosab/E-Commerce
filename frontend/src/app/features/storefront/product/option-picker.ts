import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ProductDetail } from '../../../core/catalog/catalog.models';

export type ProductOption = ProductDetail['options'][number];

/** One option, such as a size or a colour, as a row of radio buttons. */
@Component({
  selector: 'app-option-picker',
  template: `
    <fieldset>
      <legend>
        <bdi>{{ option().name }}</bdi>
      </legend>
      @for (value of option().values; track value.id) {
        <label>
          <input
            type="radio"
            [name]="'option-' + option().id"
            [value]="value.id"
            [checked]="value.id === selected()"
            (change)="picked.emit(value.id)"
          />
          <span class="face">
            @if (value.swatchHex) {
              <span class="swatch" [style.background]="value.swatchHex" aria-hidden="true"></span>
            }
            <span
              ><bdi>{{ value.name }}</bdi></span
            >
          </span>
        </label>
      }
    </fieldset>
  `,
  styles: `
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;
      min-width: 0;
      margin: 0 0 var(--space-4);
      padding: 0;
      border: 0;
    }
    legend {
      float: none;
      margin-block-end: var(--space-2);
      font-size: var(--fs-base);
      font-weight: var(--fw-bold);
    }
    label {
      position: relative;
      max-width: 100%;
      cursor: pointer;
    }
    // The real radio covers the chip, so a tap anywhere chooses it.
    input {
      position: absolute;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
    .face {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: var(--tap);
      padding-inline: var(--space-4);
      border-radius: var(--r-m);
      box-shadow: inset 0 0 0 1.5px var(--line-strong);
      font-weight: var(--fw-semibold);
      overflow-wrap: anywhere;
    }
    .swatch {
      flex: none;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px var(--line-strong);
    }
    input:checked + .face {
      background: var(--brand-soft);
      box-shadow: inset 0 0 0 2px var(--brand-text);
    }
    input:focus-visible + .face {
      outline: 3px solid var(--focus);
      outline-offset: 2px;
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OptionPicker {
  readonly option = input.required<ProductOption>();
  readonly selected = input.required<number | undefined>();
  readonly picked = output<number>();
}
