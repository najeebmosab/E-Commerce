import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { Notice } from '../../../shared/ui/feedback/notice';
import { FormField, SelectOption } from '../../../shared/ui/form-field';
import { ToggleSwitch } from '../../../shared/ui/forms/toggle-switch';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminImage, AdminProduct } from './admin-catalog.models';
import {
  LocalizedFields,
  fromLocalizedText,
  localizedForm,
  toLocalizedText,
} from './localized-fields';
import { applyCatalogError } from './server-errors';

export const IMAGE_TITLE_ID = 'image-dialog-title';

/** The same limits as the server's, which checks them again along with the content. */
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const sortOrder: ValidatorFn = (control) =>
  /^\d{1,5}$/.test(String(control.value)) ? null : { sortOrder: true };

/** Uploads a picture, or changes what is known about one. Closes with true once saved. */
@Component({
  selector: 'app-image-dialog',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    SheetFrame,
    LocalizedFields,
    FormField,
    ToggleSwitch,
    Notice,
  ],
  template: `
    <app-sheet-frame
      [title]="image() ? 'admin.images.edit' : 'admin.images.add'"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form id="image-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @if (!image()) {
          <div class="mb-3">
            <label class="form-label" for="image-file">{{ 'admin.images.file' | translate }}</label>
            <input
              #picker
              type="file"
              class="form-control"
              id="image-file"
              accept="image/jpeg,image/png,image/webp"
              [class.is-invalid]="fileProblem()"
              [attr.aria-invalid]="fileProblem() ? 'true' : null"
              [attr.aria-describedby]="
                'image-file-hint' + (fileProblem() ? ' image-file-error' : '')
              "
              (change)="choose(picker.files?.[0] ?? null)"
            />
            <div class="form-text" id="image-file-hint">
              {{ 'admin.images.fileHint' | translate }}
            </div>
            @if (fileProblem(); as problem) {
              <div class="invalid-feedback d-block" id="image-file-error">
                {{ problem | translate }}
              </div>
            }
          </div>
        }
        <app-localized-fields
          prefix="image-alt"
          label="admin.images.alt"
          [group]="form.controls.alt"
        />
        @if (values().length > 1) {
          <app-form-field
            name="image-value"
            label="admin.images.forValue"
            type="select"
            [optional]="true"
            [options]="values()"
            [control]="form.controls.optionValueId"
          />
        }
        @if (image(); as current) {
          <app-form-field
            name="image-order"
            label="admin.images.order"
            type="number"
            hint="admin.images.orderHint"
            [control]="form.controls.sortOrder"
          />
          @if (!current.isPrimary) {
            <app-toggle-switch
              name="image-primary"
              label="admin.images.makePrimary"
              [control]="form.controls.isPrimary"
            />
          }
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
        form="image-form"
        class="btn btn-primary"
        [disabled]="pending()"
      >
        @if (pending()) {
          <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
        }
        {{ (image() ? 'admin.save' : 'admin.images.upload') | translate }}
      </button>
    </app-sheet-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(AdminCatalogApi);
  private readonly language = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = IMAGE_TITLE_ID;
  private productId = 0;
  private file: File | null = null;
  protected readonly image = signal<AdminImage | null>(null);
  protected readonly values = signal<SelectOption[]>([]);
  protected readonly fileProblem = signal<string | null>(null);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    alt: localizedForm(200),
    optionValueId: new FormControl('', { nonNullable: true }),
    sortOrder: new FormControl('0', { nonNullable: true, validators: sortOrder }),
    isPrimary: new FormControl(false, { nonNullable: true }),
  });

  /** Called by whoever opens the dialog. */
  start(product: AdminProduct, image: AdminImage | null): void {
    this.productId = product.id;
    this.image.set(image);
    const language = this.language.current().code;
    this.values.set([
      { value: '', label: 'admin.images.everyValue' },
      ...product.options.flatMap((option) =>
        option.values.map((value) => ({
          value: String(value.id),
          label: `${localized(option.name, language)}: ${localized(value.name, language)}`,
        })),
      ),
    ]);
    if (image) {
      fromLocalizedText(this.form.controls.alt, image.alt);
      this.form.patchValue({
        optionValueId: String(image.optionValueId ?? ''),
        sortOrder: String(image.sortOrder),
        isPrimary: image.isPrimary,
      });
    }
  }

  protected choose(file: File | null): void {
    this.file = file;
    this.fileProblem.set(file ? this.check(file) : null);
  }

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    const image = this.image();
    if (!image) {
      this.fileProblem.set(this.file ? this.check(this.file) : 'common.field.required');
    }
    if (this.fileProblem()) {
      this.host.nativeElement.querySelector<HTMLInputElement>('#image-file')?.focus();
      return;
    }
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const values = this.form.getRawValue();
    const alt = toLocalizedText(this.form.controls.alt);
    const optionValueId = values.optionValueId ? Number(values.optionValueId) : null;
    const request: Observable<AdminImage> = image
      ? this.api.updateImage(this.productId, image.id, {
          alt,
          optionValueId,
          isPrimary: values.isPrimary,
          sortOrder: Number(values.sortOrder),
        })
      : this.api.uploadImage(this.productId, this.file!, alt, optionValueId);
    request.subscribe({
      next: () => this.modal.close(true),
      error: (error: unknown) => {
        this.pending.set(false);
        this.failure.set(applyCatalogError(this.form, error));
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }

  private check(file: File): string | null {
    if (!TYPES.includes(file.type)) {
      return 'admin.failure.unsupported_media_type';
    }
    return file.size > MAX_BYTES ? 'admin.failure.file_too_large' : null;
  }
}
