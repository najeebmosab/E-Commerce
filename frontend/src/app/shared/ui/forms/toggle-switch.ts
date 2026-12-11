import { ChangeDetectionStrategy, Component, OnInit, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { redrawOnChange } from './field-state';

/** A setting that is on or off and takes effect as such. */
@Component({
  selector: 'app-toggle-switch',
  imports: [ReactiveFormsModule, TranslatePipe],
  template: `
    <label>
      <span class="words">
        <b [id]="name() + '-label'">{{ label() | translate }}</b>
        @if (note(); as text) {
          <small [id]="name() + '-note'">{{ text | translate }}</small>
        }
      </span>
      <input
        type="checkbox"
        role="switch"
        [id]="name()"
        [name]="name()"
        [formControl]="control()"
        [attr.aria-labelledby]="name() + '-label'"
        [attr.aria-describedby]="note() ? name() + '-note' : null"
      />
    </label>
  `,
  styles: `
    label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
      min-height: 3.5rem;
      padding-block: 0.625rem;
      border-bottom: 1px solid var(--line);
      cursor: pointer;
    }
    .words {
      min-width: 0;
    }
    b {
      display: block;
      font-weight: var(--fw-semibold);
    }
    small {
      display: block;
      color: var(--muted);
      font-size: var(--fs-s);
    }
    input {
      appearance: none;
      position: relative;
      flex: none;
      width: 3.25rem;
      height: 2rem;
      margin: 0;
      border: 0;
      border-radius: var(--r-pill);
      background: var(--line-strong);
      cursor: pointer;
      transition: background-color var(--dur-fast);
    }
    input::after {
      content: '';
      position: absolute;
      top: 0.25rem;
      inset-inline-start: 0.25rem;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 50%;
      background: #fff;
      transition: inset-inline-start var(--dur-fast);
    }
    input:checked {
      background: var(--brand);
    }
    input:checked::after {
      inset-inline-start: 1.5rem;
    }
    input:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    /* Windows high contrast removes backgrounds; keep the knob visible. */
    @media (forced-colors: active) {
      input {
        border: 1px solid;
      }
      input::after {
        background: CanvasText;
      }
    }
  `,
  host: { class: 'd-block mb-3' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleSwitch implements OnInit {
  readonly control = input.required<FormControl<boolean>>();
  readonly name = input.required<string>();
  /** Translation keys. */
  readonly label = input.required<string>();
  readonly note = input<string | null>(null);

  private readonly watch = redrawOnChange();

  ngOnInit(): void {
    this.watch(this.control());
  }
}
