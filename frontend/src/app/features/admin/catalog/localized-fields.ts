import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { LocalizedText } from '../../../core/catalog/catalog.models';
import { LANGUAGES } from '../../../core/i18n/languages';
import { FieldType, FormField } from '../../../shared/ui/form-field';

export type LocalizedForm = FormGroup<{
  en: FormControl<string>;
  ar: FormControl<string>;
  he: FormControl<string>;
}>;

/** Only spaces count as missing, as on the server. */
const notBlank: ValidatorFn = (control) =>
  (control.value as string).trim() ? null : { required: true };

/** One control per language. English is the one that must be filled in. */
export function localizedForm(maxLength: number, englishRequired = true): LocalizedForm {
  const control = (...validators: ValidatorFn[]) =>
    new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(maxLength), ...validators],
    });
  return new FormGroup({
    en: englishRequired ? control(notBlank) : control(),
    ar: control(),
    he: control(),
  });
}

export function toLocalizedText(form: LocalizedForm): LocalizedText {
  const { en, ar, he } = form.getRawValue();
  return { en: en.trim() || null, ar: ar.trim() || null, he: he.trim() || null };
}

export function fromLocalizedText(form: LocalizedForm, text: LocalizedText | null): void {
  form.setValue({ en: text?.en ?? '', ar: text?.ar ?? '', he: text?.he ?? '' });
}

/** The same text in three languages, each field written in its own direction. */
@Component({
  selector: 'app-localized-fields',
  imports: [FormField],
  template: `
    @for (language of languages; track language.code) {
      <app-form-field
        [name]="prefix() + '-' + language.code"
        [label]="label() + '.' + language.code"
        [type]="type()"
        [rows]="rows()"
        [optional]="language.code !== 'en' || !englishRequired()"
        [contentLanguage]="language.code"
        [hint]="language.code === 'en' ? null : fallbackHint()"
        [control]="group().controls[language.code]"
      />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocalizedFields {
  readonly group = input.required<LocalizedForm>();
  /** Makes the ids of the three fields unique on the page. */
  readonly prefix = input.required<string>();
  /** Translation key with one child per language. */
  readonly label = input.required<string>();
  readonly type = input<FieldType>('text');
  readonly rows = input(4);
  readonly englishRequired = input(true);
  /** Translation key shown under the two translations. */
  readonly fallbackHint = input<string | null>(null);
  protected readonly languages = LANGUAGES;
}
