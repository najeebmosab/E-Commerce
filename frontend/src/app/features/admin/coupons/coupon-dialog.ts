import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { Coupon, CouponInput, CouponType } from '../../../core/orders/orders.models';
import { Notice } from '../../../shared/ui/feedback/notice';
import { Checkbox } from '../../../shared/ui/forms/checkbox';
import { FormField, SelectOption } from '../../../shared/ui/form-field';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { applyCatalogError } from '../catalog/server-errors';
import { CouponsApi } from './coupons.api';

export const COUPON_TITLE_ID = 'coupon-dialog-title';

/** Dates are whole days, in UTC: a coupon starts at 00:00:00 of its first day and ends at 23:59:59 of its last. */
export const dayStart = (day: string): string => `${day}T00:00:00Z`;
export const dayEnd = (day: string): string => `${day}T23:59:59Z`;
export const dayOf = (instant: string): string => instant.slice(0, 10);

const number = (value: string): number | null => (value.trim() === '' ? null : Number(value));

/** Creates or changes a coupon. Closes with true once saved; past orders are never touched by a change. */
@Component({
  selector: 'app-coupon-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, FormField, Notice, Checkbox],
  template: `
    <app-sheet-frame
      [title]="coupon() ? 'admin.coupons.edit' : 'admin.coupons.add'"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form id="coupon-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-form-field name="coupon-code" label="admin.coupons.code" [control]="form.controls.code" />
        <app-form-field
          name="coupon-type"
          label="admin.coupons.type"
          type="select"
          [options]="types"
          [control]="form.controls.type"
        />
        <app-form-field
          name="coupon-value"
          [label]="form.controls.type.value === 'Percent' ? 'admin.coupons.percent' : 'admin.coupons.amount'"
          type="number"
          [control]="form.controls.value"
        />
        <app-form-field
          name="coupon-min"
          label="admin.coupons.minSubtotal"
          type="number"
          [optional]="true"
          [control]="form.controls.minSubtotal"
        />
        <app-form-field
          name="coupon-limit"
          label="admin.coupons.usageLimit"
          type="number"
          [optional]="true"
          hint="admin.coupons.usageLimitHint"
          [control]="form.controls.usageLimit"
        />
        <app-form-field name="coupon-start" label="admin.coupons.startsAt" type="date" [control]="form.controls.startsAt" />
        <app-form-field name="coupon-end" label="admin.coupons.endsAt" type="date" hint="admin.coupons.endsHint" [control]="form.controls.endsAt" />
        <app-checkbox name="coupon-active" label="admin.coupons.active" [control]="form.controls.isActive" />
      </form>
      <button sheetActions type="button" class="btn btn-outline-secondary" (click)="modal.dismiss()">
        {{ 'common.cancel' | translate }}
      </button>
      <button sheetActions type="submit" form="coupon-form" class="btn btn-primary" [disabled]="pending()">
        {{ 'admin.save' | translate }}
      </button>
    </app-sheet-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CouponDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(CouponsApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = COUPON_TITLE_ID;
  protected readonly coupon = signal<Coupon | null>(null);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly types: SelectOption[] = [
    { value: 'Percent', label: 'admin.coupons.typePercent' },
    { value: 'Fixed', label: 'admin.coupons.typeFixed' },
  ];
  protected readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(32), Validators.pattern(/^[A-Za-z0-9_-]+$/)],
    }),
    type: new FormControl<string>('Percent', { nonNullable: true }),
    value: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.min(0.01)] }),
    minSubtotal: new FormControl('', { nonNullable: true, validators: [Validators.min(0)] }),
    usageLimit: new FormControl('', { nonNullable: true, validators: [Validators.min(1)] }),
    startsAt: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    endsAt: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  start(coupon: Coupon | null): void {
    this.coupon.set(coupon);
    if (coupon) {
      this.form.setValue({
        code: coupon.code,
        type: coupon.type,
        value: String(coupon.value),
        minSubtotal: coupon.minSubtotal === null ? '' : String(coupon.minSubtotal),
        usageLimit: coupon.usageLimit === null ? '' : String(coupon.usageLimit),
        startsAt: dayOf(coupon.startsAt),
        endsAt: dayOf(coupon.endsAt),
        isActive: coupon.isActive,
      });
    }
  }

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    const v = this.form.getRawValue();
    if (v.type === 'Percent' && Number(v.value) > 100) {
      this.form.controls.value.setErrors({ server: { code: 'out_of_range' } });
    }
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    if (v.endsAt < v.startsAt) {
      this.form.controls.endsAt.setErrors({ server: { code: 'out_of_range' } });
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    const input: CouponInput = {
      code: v.code.trim(),
      type: v.type as CouponType,
      value: Number(v.value),
      minSubtotal: number(v.minSubtotal),
      usageLimit: number(v.usageLimit),
      startsAt: dayStart(v.startsAt),
      endsAt: dayEnd(v.endsAt),
      isActive: v.isActive,
      rowVersion: this.coupon()?.rowVersion,
    };
    this.pending.set(true);
    this.api.save(this.coupon()?.id ?? null, input).subscribe({
      next: () => this.modal.close(true),
      error: (error: unknown) => {
        this.pending.set(false);
        this.failure.set(
          applyCatalogError(this.form, error, {
            duplicate_code: { field: 'code', code: 'code_taken' },
            usage_limit_below_redeemed: { field: 'usageLimit', code: 'below_redeemed' },
          }),
        );
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }
}
