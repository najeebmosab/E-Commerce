import { ChangeDetectionStrategy, Component, OnInit, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FieldError } from './field-error';
import { problemOf, redrawOnChange } from './field-state';

/** A checkbox whose whole row can be tapped. */
@Component({
  selector: 'app-checkbox',
  imports: [ReactiveFormsModule, TranslatePipe, FieldError],
  template: `
    <label>
      <input
        type="checkbox"
        class="form-check-input"
        [id]="name()"
        [name]="name()"
        [formControl]="control()"
        [attr.aria-invalid]="problem() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
      />
      <span>{{ label() | translate }}</span>
    </label>
    @if (note(); as text) {
      <div class="form-text note" [id]="name() + '-note'">{{ text | translate }}</div>
    }
    @if (problem(); as found) {
      <app-field-error [id]="name() + '-error'" [problem]="found" />
    }
  `,
  styles: `
    label {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      min-height: var(--tap);
      cursor: pointer;
    }
    input {
      width: 1.375rem;
      height: 1.375rem;
      margin: 0;
      float: none;
      flex: none;
    }
    label:has(:disabled) {
      color: var(--muted);
      cursor: not-allowed;
    }
    .note {
      margin: 0;
      padding-inline-start: 2.125rem;
    }
  `,
  host: { class: 'd-block mb-3' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkbox implements OnInit {
  readonly control = input.required<FormControl<boolean>>();
  readonly name = input.required<string>();
  /** Translation keys. */
  readonly label = input.required<string>();
  readonly note = input<string | null>(null);

  private readonly watch = redrawOnChange();
  protected readonly problem = () => problemOf(this.control());

  ngOnInit(): void {
    this.watch(this.control());
  }

  protected describedBy(): string | null {
    const ids = [
      this.note() ? `${this.name()}-note` : null,
      this.problem() ? `${this.name()}-error` : null,
    ].filter(Boolean);
    return ids.length ? ids.join(' ') : null;
  }
}
