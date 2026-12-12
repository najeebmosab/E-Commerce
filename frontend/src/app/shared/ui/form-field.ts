import { ChangeDetectionStrategy, Component, OnInit, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageCode, findLanguage } from '../../core/i18n/languages';
import { FieldError } from './forms/field-error';
import { FieldProblem, problemOf, redrawOnChange } from './forms/field-state';

export type FieldType =
  'text' | 'email' | 'password' | 'tel' | 'number' | 'date' | 'select' | 'textarea';

export interface SelectOption {
  value: string;
  /** Translation key, or the text itself for data such as a name. */
  label: string;
}

/** Typed left to right in every language. */
const LEFT_TO_RIGHT: readonly FieldType[] = ['email', 'password', 'tel', 'number', 'date'];

/** Label, control, hint and translated error, wired together for assistive technology. */
@Component({
  selector: 'app-form-field',
  imports: [ReactiveFormsModule, TranslatePipe, FieldError],
  template: `
    <label class="form-label" [for]="name()">
      {{ label() | translate }}
      <!-- The design marks the optional fields; every other field is required. -->
      @if (optional() && markOptional()) {
        <span class="optional">({{ 'common.field.optional' | translate }})</span>
      }
    </label>
    <div class="control" [attr.dir]="direction()" [attr.lang]="contentLanguage()">
      @switch (type()) {
        @case ('select') {
          <select
            class="form-select"
            [id]="name()"
            [name]="name()"
            [formControl]="control()"
            [attr.autocomplete]="autocomplete()"
            [attr.required]="optional() ? null : ''"
            [class.is-invalid]="problem()"
            [attr.aria-invalid]="problem() ? 'true' : null"
            [attr.aria-describedby]="describedBy()"
          >
            @for (option of options(); track option.value) {
              <option [value]="option.value">{{ option.label | translate }}</option>
            }
          </select>
        }
        @case ('textarea') {
          <textarea
            class="form-control"
            [id]="name()"
            [name]="name()"
            [rows]="rows()"
            [formControl]="control()"
            [attr.autocomplete]="autocomplete()"
            [attr.required]="optional() ? null : ''"
            [class.is-invalid]="problem()"
            [attr.aria-invalid]="problem() ? 'true' : null"
            [attr.aria-describedby]="describedBy()"
          ></textarea>
        }
        @default {
          <input
            class="form-control"
            [id]="name()"
            [name]="name()"
            [type]="revealed() ? 'text' : type()"
            [formControl]="control()"
            [attr.autocomplete]="autocomplete()"
            [attr.autocapitalize]="leftToRight() ? 'none' : null"
            [attr.spellcheck]="leftToRight() ? 'false' : null"
            [attr.required]="optional() ? null : ''"
            [class.is-invalid]="problem()"
            [attr.aria-invalid]="problem() ? 'true' : null"
            [attr.aria-describedby]="describedBy()"
            [class.has-reveal]="type() === 'password'"
          />
          @if (type() === 'password') {
            <button
              type="button"
              class="icon-btn reveal"
              [disabled]="control().disabled"
              [attr.aria-label]="'common.field.showPassword' | translate"
              [attr.aria-pressed]="revealed()"
              [attr.aria-controls]="name()"
              (click)="revealed.set(!revealed())"
            >
              <i
                class="bi"
                [class.bi-eye]="!revealed()"
                [class.bi-eye-slash]="revealed()"
                aria-hidden="true"
              ></i>
            </button>
          }
        }
      }
    </div>
    @if (hint(); as text) {
      <div class="form-text" [id]="name() + '-hint'">{{ text | translate }}</div>
    }
    @if (problem(); as found) {
      <app-field-error [id]="name() + '-error'" [problem]="found" />
    }
  `,
  styles: `
    .optional {
      color: var(--muted);
      font-weight: var(--fw-regular);
    }
    /* A button inside the end of a password input, which always runs left to right. */
    .control {
      position: relative;
    }
    .has-reveal {
      padding-right: 3.5rem;
    }
    .has-reveal.is-invalid {
      background-position: right 3.25rem center;
    }
    .reveal {
      position: absolute;
      top: 0;
      right: 0;
    }
  `,
  // The `type` input would otherwise stay on this element as an attribute, where Bootstrap's
  // right-to-left rule for [type=email] turns the label and the error left to right.
  host: { class: 'd-block mb-3', '[attr.type]': 'null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormField implements OnInit {
  readonly control = input.required<FormControl<string>>();
  readonly name = input.required<string>();
  /** Translation key. */
  readonly label = input.required<string>();
  readonly type = input<FieldType>('text');
  readonly autocomplete = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly optional = input(false);
  /** Off where nothing is required, as among filters, so the word would be on every field. */
  readonly markOptional = input(true);
  /** For codes such as an SKU, which read left to right although the type is text. */
  readonly ltr = input(false);
  /** For a translation: the field is written in that language's direction, whatever the page uses. */
  readonly contentLanguage = input<LanguageCode | null>(null);
  readonly options = input<readonly SelectOption[]>([]);
  readonly rows = input(4);

  protected readonly revealed = signal(false);
  protected readonly leftToRight = computed(
    () => this.ltr() || LEFT_TO_RIGHT.includes(this.type()),
  );
  protected readonly direction = computed(() => {
    const language = this.contentLanguage();
    if (language) {
      return findLanguage(language).direction;
    }
    return this.leftToRight() ? 'ltr' : null;
  });
  private readonly watch = redrawOnChange();

  ngOnInit(): void {
    this.watch(this.control());
  }

  protected problem(): FieldProblem | null {
    const found = problemOf(this.control());
    return found?.code === 'invalid_format' && this.type() === 'email'
      ? { code: 'invalid_email' }
      : found;
  }

  protected describedBy(): string | null {
    const ids = [
      this.hint() ? `${this.name()}-hint` : null,
      this.problem() ? `${this.name()}-error` : null,
    ].filter(Boolean);
    return ids.length ? ids.join(' ') : null;
  }
}
