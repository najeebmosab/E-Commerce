import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { Notice } from '../../../shared/ui/feedback/notice';
import { FormField } from '../../../shared/ui/form-field';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminOption, AdminOptionValue, AdminProduct } from './admin-catalog.models';
import {
  LocalizedFields,
  LocalizedForm,
  fromLocalizedText,
  localizedForm,
  toLocalizedText,
} from './localized-fields';
import { applyCatalogError } from './server-errors';

export const OPTIONS_TITLE_ID = 'options-dialog-title';

type ValueForm = FormGroup<{
  id: FormControl<number | null>;
  name: LocalizedForm;
  swatchHex: FormControl<string>;
}>;

type OptionForm = FormGroup<{
  id: FormControl<number | null>;
  name: LocalizedForm;
  values: FormArray<ValueForm>;
}>;

function valueForm(value?: AdminOptionValue): ValueForm {
  const form: ValueForm = new FormGroup({
    id: new FormControl(value?.id ?? null),
    name: localizedForm(50),
    swatchHex: new FormControl(value?.swatchHex ?? '', {
      nonNullable: true,
      validators: Validators.pattern(/^#[0-9A-Fa-f]{6}$/),
    }),
  });
  fromLocalizedText(form.controls.name, value?.name ?? null);
  return form;
}

function optionForm(option?: AdminOption): OptionForm {
  const form: OptionForm = new FormGroup({
    id: new FormControl(option?.id ?? null),
    name: localizedForm(50),
    values: new FormArray(option ? option.values.map((v) => valueForm(v)) : [valueForm()]),
  });
  fromLocalizedText(form.controls.name, option?.name ?? null);
  return form;
}

/**
 * The options of a product and their values. Once a variant exists the options themselves are fixed:
 * only values can be added, renamed and, while unused, removed. Closes with true once saved.
 */
@Component({
  selector: 'app-options-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, LocalizedFields, FormField, Notice],
  template: `
    <app-sheet-frame title="admin.options.title" [titleId]="titleId" (closed)="modal.dismiss()">
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      @if (frozen()) {
        <app-notice>{{ 'admin.options.frozen' | translate }}</app-notice>
      }
      <form id="options-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @for (option of options.controls; track option; let i = $index) {
          <fieldset [formGroup]="option">
            <legend>{{ 'admin.options.option' | translate: { number: i + 1 } }}</legend>
            <app-localized-fields
              [prefix]="'option-' + i"
              label="admin.options.name"
              [group]="option.controls.name"
            />
            @for (value of option.controls.values.controls; track value; let j = $index) {
              <fieldset class="value">
                <legend>{{ 'admin.options.value' | translate: { number: j + 1 } }}</legend>
                <app-localized-fields
                  [prefix]="'value-' + i + '-' + j"
                  label="admin.options.valueName"
                  [group]="value.controls.name"
                />
                <app-form-field
                  [name]="'swatch-' + i + '-' + j"
                  label="admin.options.swatch"
                  hint="admin.options.swatchHint"
                  [optional]="true"
                  [ltr]="true"
                  [control]="value.controls.swatchHex"
                />
                @if (option.controls.values.length > 1) {
                  <button
                    type="button"
                    class="btn btn-link px-0"
                    [disabled]="used(value.controls.id.value)"
                    (click)="option.controls.values.removeAt(j)"
                  >
                    {{ 'admin.options.removeValue' | translate: { number: j + 1 } }}
                  </button>
                }
              </fieldset>
            }
            <div class="d-flex flex-wrap gap-2 mb-3">
              <button type="button" class="btn btn-outline-secondary" (click)="addValue(option)">
                {{ 'admin.options.addValue' | translate }}
              </button>
              @if (!frozen()) {
                <button type="button" class="btn btn-link" (click)="options.removeAt(i)">
                  {{ 'admin.options.removeOption' | translate: { number: i + 1 } }}
                </button>
              }
            </div>
          </fieldset>
        }
      </form>
      @if (!frozen() && options.length < 2) {
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="add-option"
          (click)="addOption()"
        >
          {{ 'admin.options.addOption' | translate }}
        </button>
      }
      <button
        sheetActions
        type="button"
        class="btn btn-outline-secondary"
        (click)="modal.dismiss()"
      >
        {{ 'common.cancel' | translate }}
      </button>
      <button
        sheetActions
        type="submit"
        form="options-form"
        class="btn btn-primary"
        [disabled]="pending()"
      >
        {{ 'admin.save' | translate }}
      </button>
    </app-sheet-frame>
  `,
  styles: `
    fieldset {
      min-width: 0;
      padding-top: var(--space-2);
      border-top: 1px solid var(--line);
    }
    .value {
      padding-inline-start: var(--space-3);
    }
    legend {
      font-size: var(--fs-m);
      font-weight: var(--fw-semibold);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OptionsDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(AdminCatalogApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = OPTIONS_TITLE_ID;
  private readonly product = signal<AdminProduct | null>(null);
  protected readonly frozen = signal(false);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly options = new FormArray<OptionForm>([]);
  protected readonly form = new FormGroup({ options: this.options });

  /** Called by whoever opens the dialog. */
  start(product: AdminProduct): void {
    this.product.set(product);
    this.frozen.set(product.variants.length > 0);
    product.options.forEach((option) => this.options.push(optionForm(option)));
  }

  protected used(valueId: number | null): boolean {
    const product = this.product();
    return (
      valueId !== null &&
      !!product &&
      (product.variants.some((v) => v.optionValueIds.includes(valueId)) ||
        product.images.some((image) => image.optionValueId === valueId))
    );
  }

  protected addOption(): void {
    this.options.push(optionForm());
  }

  protected addValue(option: OptionForm): void {
    option.controls.values.push(valueForm());
  }

  protected save(): void {
    const product = this.product();
    if (this.pending() || !product) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    this.api
      .setOptions(
        product.id,
        this.options.controls.map((option) => ({
          id: option.controls.id.value,
          name: toLocalizedText(option.controls.name),
          values: option.controls.values.controls.map((value) => ({
            id: value.controls.id.value,
            name: toLocalizedText(value.controls.name),
            swatchHex: value.controls.swatchHex.value || null,
          })),
        })),
        product.rowVersion,
      )
      .subscribe({
        next: () => this.modal.close(true),
        error: (error: unknown) => {
          this.pending.set(false);
          this.failure.set(applyCatalogError(this.form, error));
          focusFirstInvalid(this.host.nativeElement);
        },
      });
  }
}
