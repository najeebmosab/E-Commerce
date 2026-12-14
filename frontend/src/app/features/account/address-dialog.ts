import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountApi, Address } from '../../core/account/account.api';
import { Notice } from '../../shared/ui/feedback/notice';
import { FormField } from '../../shared/ui/form-field';
import { Checkbox } from '../../shared/ui/forms/checkbox';
import { SheetFrame } from '../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid, textControl } from '../auth/auth-forms';
import { applyFormError } from './account-errors';

export const ADDRESS_TITLE_ID = 'address-dialog-title';

// A value of only spaces counts as missing, as on the server.
const needed = (max: number) =>
  textControl(
    (control) => (String(control.value).trim() ? null : { required: true }),
    Validators.maxLength(max),
  );

/** Adds an address or changes one. Closes with true once it is saved. */
@Component({
  selector: 'app-address-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, FormField, Checkbox, Notice],
  template: `
    <app-sheet-frame
      [title]="address() ? 'auth.address.edit' : 'auth.address.add'"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form id="address-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-form-field name="label" label="auth.address.label" [control]="form.controls.label" />
        <app-form-field
          name="recipientName"
          label="auth.address.recipientName"
          autocomplete="name"
          [control]="form.controls.recipientName"
        />
        <app-form-field
          name="phone"
          label="auth.profile.phone"
          type="tel"
          autocomplete="tel"
          [control]="form.controls.phone"
        />
        <app-form-field
          name="city"
          label="auth.address.city"
          autocomplete="address-level2"
          [control]="form.controls.city"
        />
        <app-form-field
          name="street"
          label="auth.address.street"
          autocomplete="address-line1"
          [control]="form.controls.street"
        />
        <app-form-field
          name="building"
          label="auth.address.building"
          autocomplete="address-line2"
          [control]="form.controls.building"
        />
        <app-form-field
          name="postalCode"
          label="auth.address.postalCode"
          autocomplete="postal-code"
          [ltr]="true"
          [optional]="true"
          [control]="form.controls.postalCode"
        />
        <app-form-field
          name="notes"
          label="auth.address.notes"
          type="textarea"
          [rows]="2"
          [optional]="true"
          [control]="form.controls.notes"
        />
        @if (!address()?.isDefault) {
          <app-checkbox
            name="isDefault"
            label="auth.address.useAsDefault"
            [control]="form.controls.isDefault"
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
        form="address-form"
        class="btn btn-primary"
        [disabled]="pending()"
      >
        {{ 'auth.address.save' | translate }}
      </button>
    </app-sheet-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddressDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(AccountApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = ADDRESS_TITLE_ID;
  protected readonly address = signal<Address | null>(null);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    label: needed(40),
    recipientName: needed(100),
    phone: needed(30),
    city: needed(80),
    street: needed(120),
    building: needed(40),
    postalCode: textControl(Validators.maxLength(20)),
    notes: textControl(Validators.maxLength(300)),
    isDefault: new FormControl(false, { nonNullable: true }),
  });

  /** Called by the list that opens the dialog. */
  start(address: Address | null): void {
    this.address.set(address);
    if (address) {
      this.form.patchValue({
        ...address,
        postalCode: address.postalCode ?? '',
        notes: address.notes ?? '',
      });
    }
  }

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const value = this.form.getRawValue();
    this.api
      .saveAddress(this.address()?.id ?? null, {
        ...value,
        postalCode: value.postalCode.trim() || null,
        notes: value.notes.trim() || null,
      })
      .subscribe({
        next: () => this.modal.close(true),
        error: (error: unknown) => {
          this.pending.set(false);
          this.failure.set(applyFormError(this.form, error));
          focusFirstInvalid(this.host.nativeElement);
        },
      });
  }
}
