import { ChangeDetectionStrategy, Component, OnInit, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FieldError } from './field-error';
import { problemOf, redrawOnChange } from './field-state';

export interface RadioCard {
  value: string;
  /** Translation keys. */
  title: string;
  note?: string;
  icon?: string;
  disabled?: boolean;
}

/** A choice that needs a sentence of explanation, such as a way of paying. */
@Component({
  selector: 'app-radio-cards',
  imports: [ReactiveFormsModule, TranslatePipe, FieldError],
  template: `
    <fieldset [attr.aria-describedby]="problem() ? name() + '-error' : null">
      <legend>{{ label() | translate }}</legend>
      @for (option of options(); track option.value) {
        <label>
          <input
            type="radio"
            [id]="name() + '-' + option.value"
            [name]="name()"
            [value]="option.value"
            [formControl]="control()"
            [attr.disabled]="option.disabled ? '' : null"
            [attr.aria-invalid]="problem() ? 'true' : null"
            [attr.aria-labelledby]="name() + '-' + option.value + '-title'"
            [attr.aria-describedby]="option.note ? name() + '-' + option.value + '-note' : null"
          />
          <span class="face">
            @if (option.icon) {
              <i class="bi" [class]="option.icon" aria-hidden="true"></i>
            }
            <span>
              <b [id]="name() + '-' + option.value + '-title'">{{ option.title | translate }}</b>
              @if (option.note) {
                <small [id]="name() + '-' + option.value + '-note'">{{
                  option.note | translate
                }}</small>
              }
            </span>
          </span>
        </label>
      }
    </fieldset>
    @if (problem(); as found) {
      <app-field-error [id]="name() + '-error'" [problem]="found" />
    }
  `,
  styleUrl: './radio-cards.scss',
  host: { class: 'd-block mb-3' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioCards implements OnInit {
  readonly control = input.required<FormControl<string>>();
  readonly name = input.required<string>();
  /** Translation key of the question. */
  readonly label = input.required<string>();
  readonly options = input.required<readonly RadioCard[]>();

  private readonly watch = redrawOnChange();
  protected readonly problem = () => problemOf(this.control());

  ngOnInit(): void {
    this.watch(this.control());
  }
}
