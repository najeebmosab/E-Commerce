import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { Notice } from '../../../shared/ui/feedback/notice';
import { FormField, SelectOption } from '../../../shared/ui/form-field';
import { ToggleSwitch } from '../../../shared/ui/forms/toggle-switch';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminProduct, AdminVariant } from './admin-catalog.models';
import { applyCatalogError } from './server-errors';

export const VARIANT_TITLE_ID = 'variant-dialog-title';

/** Above zero with at most two decimals, as on the server. */
const price: ValidatorFn = (control) => {
  const value = String(control.value);
  return /^\d{1,7}(\.\d{1,2})?$/.test(value) && Number(value) > 0 ? null : { price: true };
};

const wholeNumber: ValidatorFn = (control) =>
  /^\d{1,6}$/.test(String(control.value)) ? null : { wholeNumber: true };

interface ChoiceField {
  name: string;
  label: string;
  options: SelectOption[];
  control: FormControl<string>;
}

/** Adds a variant or changes one. Its option values and its stock are set once. */
@Component({
  selector: 'app-variant-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, FormField, ToggleSwitch, Notice],
  template: `
    <app-sheet-frame
      [title]="variant() ? 'admin.variants.edit' : 'admin.variants.add'"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form id="variant-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @for (choice of choices(); track choice.name) {
          <app-form-field
            type="select"
            [name]="choice.name"
            [label]="choice.label"
            [options]="choice.options"
            [control]="choice.control"
          />
        }
        <app-form-field
          name="variant-sku"
          label="admin.variants.sku"
          [ltr]="true"
          [control]="form.controls.sku"
        />
        <app-form-field
          name="variant-price"
          label="admin.variants.price"
          type="number"
          hint="admin.variants.priceHint"
          [control]="form.controls.price"
        />
        @if (variant()) {
          <app-toggle-switch
            name="variant-active"
            label="admin.variants.active"
            note="admin.variants.activeNote"
            [control]="form.controls.isActive"
          />
        } @else {
          <app-form-field
            name="variant-stock"
            label="admin.variants.initialStock"
            type="number"
            hint="admin.variants.stockHint"
            [control]="form.controls.stock"
          />
        }
      </form>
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
        form="variant-form"
        class="btn btn-primary"
        [disabled]="pending()"
      >
        {{ 'admin.save' | translate }}
      </button>
    </app-sheet-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VariantDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(AdminCatalogApi);
  private readonly language = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = VARIANT_TITLE_ID;
  private productId = 0;
  protected readonly variant = signal<AdminVariant | null>(null);
  protected readonly choices = signal<ChoiceField[]>([]);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    sku: new FormControl('', {
      nonNullable: true,
      validators: [
        (control) => ((control.value as string).trim() ? null : { required: true }),
        Validators.maxLength(64),
      ],
    }),
    price: new FormControl('', { nonNullable: true, validators: price }),
    stock: new FormControl('0', { nonNullable: true, validators: wholeNumber }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  /** Called by whoever opens the dialog. */
  start(product: AdminProduct, variant: AdminVariant | null): void {
    this.productId = product.id;
    this.variant.set(variant);
    if (variant) {
      this.form.patchValue({
        sku: variant.sku,
        price: String(variant.price),
        isActive: variant.isActive,
      });
      this.form.controls.stock.disable();
      return;
    }
    const language = this.language.current().code;
    this.choices.set(
      product.options.map((option, index) => ({
        name: `variant-option-${index}`,
        label: localized(option.name, language),
        options: [
          { value: '', label: 'admin.variants.choose' },
          ...option.values.map((v) => ({
            value: String(v.id),
            label: localized(v.name, language),
          })),
        ],
        control: new FormControl('', { nonNullable: true, validators: Validators.required }),
      })),
    );
  }

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    const choices = this.choices().map((c) => c.control);
    choices.forEach((control) => control.markAsTouched());
    if (this.form.invalid || choices.some((control) => control.invalid)) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const variant = this.variant();
    const values = this.form.getRawValue();
    const common = { sku: values.sku.trim(), price: Number(values.price) };
    const request: Observable<AdminVariant> = variant
      ? this.api.updateVariant(this.productId, variant.id, {
          ...common,
          isActive: values.isActive,
          rowVersion: variant.rowVersion,
        })
      : this.api.addVariant(this.productId, {
          ...common,
          optionValueIds: choices.map((control) => Number(control.value)),
          initialStock: Number(values.stock),
        });
    request.subscribe({
      next: () => this.modal.close(true),
      error: (error: unknown) => {
        this.pending.set(false);
        // The combination is several fields, so it is explained above the form.
        this.failure.set(
          error instanceof ApiError && error.fields['optionValueIds']
            ? 'admin.variants.taken'
            : applyCatalogError(this.form, error, {
                duplicate_sku: { field: 'sku', code: 'sku_taken' },
              }),
        );
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }
}
