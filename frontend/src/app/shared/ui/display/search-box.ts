import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** A search field. `value` follows the typing; `searched` fires when Enter is pressed. */
@Component({
  selector: 'app-search-box',
  imports: [TranslatePipe],
  template: `
    <form role="search" (submit)="submit($event)">
      <label>
        <i class="bi bi-search" aria-hidden="true"></i>
        <span class="visually-hidden">{{ label() | translate }}</span>
        <input
          type="search"
          enterkeyhint="search"
          [placeholder]="label() | translate"
          [value]="value()"
          (input)="value.set($any($event.target).value)"
        />
      </label>
    </form>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    label {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      height: var(--tap);
      padding-inline: var(--space-4);
      border-radius: var(--r-pill);
      background: var(--surface-2);
      color: var(--muted);
    }
    label:focus-within {
      outline: 3px solid var(--focus);
      outline-offset: 2px;
    }
    input {
      flex: 1;
      min-width: 0;
      height: 100%;
      border: 0;
      outline: 0;
      background: transparent;
      color: var(--ink);
      font-size: var(--fs-base);
    }
    input::placeholder {
      color: var(--muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBox {
  /** Translation key. Also the placeholder. */
  readonly label = input.required<string>();
  readonly value = model('');
  readonly searched = output<string>();

  protected submit(event: Event): void {
    event.preventDefault();
    this.searched.emit(this.value().trim());
  }
}
