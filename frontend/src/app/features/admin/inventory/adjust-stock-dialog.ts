import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { startWith } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { Notice } from '../../../shared/ui/feedback/notice';
import { FormField } from '../../../shared/ui/form-field';
import { QuantityStepper } from '../../../shared/ui/forms/quantity-stepper';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { applyCatalogError } from '../catalog/server-errors';
import { InventoryApi } from './inventory.api';
import { InventoryRow } from './inventory.models';

export const ADJUST_TITLE_ID = 'adjust-stock-title';

/** The largest change one request may make, as on the server. */
const MOST = 1_000_000;

/** The number a signed text such as "+10" or "-3" stands for, or null. */
export function signedNumber(text: string): number | null {
  // A phone keyboard may produce the typographic minus.
  const plain = text.trim().replace('−', '-');
  return /^[+-]?\d{1,7}$/.test(plain) ? Number(plain) : null;
}

/**
 * Adds to or removes from the stock of one variant, with a reason. One dialog is one adjustment: it
 * sends the same request identifier however often it is submitted, so a retry after a lost answer
 * cannot change the stock twice.
 */
@Component({
  selector: 'app-adjust-stock-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, FormField, QuantityStepper, Notice],
  template: `
    <app-sheet-frame
      title="admin.inventory.adjustTitle"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (row(); as variant) {
        <p class="subject">
          <b
            ><bdi>{{ variant.productName }}</bdi></b
          >
          @if (variant.options) {
            <span
              ><bdi>{{ variant.options }}</bdi></span
            >
          }
          <small
            ><bdi dir="ltr">{{ variant.sku }}</bdi></small
          >
        </p>
      }
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form id="adjust-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-form-field
          name="adjust-change"
          label="admin.inventory.change"
          hint="admin.inventory.changeHint"
          [ltr]="true"
          [control]="form.controls.change"
        />
        <app-quantity-stepper
          class="mb-3"
          label="admin.inventory.change"
          [min]="-current()"
          [max]="most"
          [formControl]="steps"
        />
        <dl class="preview" aria-live="polite" aria-atomic="true">
          <div>
            <dt>{{ 'admin.inventory.current' | translate }}</dt>
            <dd data-testid="current-quantity">{{ current() }}</dd>
          </div>
          <i class="bi bi-arrow-right mirrored" aria-hidden="true"></i>
          <div [class.below]="after() < 0">
            <dt>{{ 'admin.inventory.after' | translate }}</dt>
            <dd data-testid="new-quantity">
              <bdi dir="ltr">{{ after() }}</bdi>
            </dd>
          </div>
        </dl>
        <app-form-field
          type="textarea"
          name="adjust-note"
          label="admin.inventory.note"
          hint="admin.inventory.noteHint"
          [rows]="3"
          [control]="form.controls.note"
        />
      </form>
      <button
        sheetActions
        type="button"
        class="btn btn-outline-secondary"
        (click)="modal.dismiss()"
      >
        {{ (superseded() ? 'common.close' : 'common.cancel') | translate }}
      </button>
      <button
        sheetActions
        type="submit"
        form="adjust-form"
        class="btn btn-primary"
        data-testid="save-adjustment"
        [disabled]="pending() || superseded()"
      >
        {{ 'admin.inventory.save' | translate }}
      </button>
    </app-sheet-frame>
  `,
  styles: `
    .subject {
      display: grid;
      overflow-wrap: anywhere;
    }
    small {
      color: var(--muted);
    }
    app-quantity-stepper {
      display: flex;
      justify-content: center;
    }
    .preview {
      display: flex;
      align-items: center;
      justify-content: space-around;
      gap: var(--space-3);
      margin: 0 0 var(--space-4);
      padding: var(--space-3);
      border-radius: var(--r-s);
      background: var(--surface-2);
      text-align: center;
    }
    dt {
      color: var(--muted);
      font-size: var(--fs-s);
      font-weight: var(--fw-regular);
    }
    dd {
      margin: 0;
      font-family: var(--f-display);
      font-size: var(--fs-xl);
      font-weight: var(--fw-bold);
    }
    .below dd {
      color: var(--danger);
    }
    :host-context([dir='rtl']) .mirrored {
      transform: scaleX(-1);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdjustStockDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(InventoryApi);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = ADJUST_TITLE_ID;
  protected readonly most = MOST;
  protected readonly row = signal<InventoryRow | null>(null);
  /** As the list showed it, or newer if the server refused a change since. */
  protected readonly current = signal(0);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  /** An earlier attempt turned out to be saved, so nothing more may be sent from here. */
  protected readonly superseded = signal(false);
  private readonly requestId = crypto.randomUUID();

  protected readonly form = new FormGroup({
    change: new FormControl('', {
      nonNullable: true,
      validators: (control) => this.checkChange(control),
    }),
    note: new FormControl('', {
      nonNullable: true,
      validators: [
        (control) => ((control.value as string).trim() ? null : { required: true }),
        Validators.maxLength(500),
      ],
    }),
  });
  /** The same change, stepped one at a time. */
  protected readonly steps = new FormControl(0, { nonNullable: true });

  private readonly typed = toSignal(this.form.controls.change.valueChanges.pipe(startWith('')), {
    initialValue: '',
  });
  protected readonly after = () => this.current() + (signedNumber(this.typed()) ?? 0);

  constructor() {
    this.form.controls.change.valueChanges.subscribe((text) =>
      this.steps.setValue(signedNumber(text) ?? 0, { emitEvent: false }),
    );
    this.steps.valueChanges.subscribe((value) => {
      this.form.controls.change.markAsTouched();
      this.form.controls.change.setValue(value > 0 ? `+${value}` : value ? String(value) : '');
    });
  }

  /** Called by whoever opens the dialog. */
  start(row: InventoryRow): void {
    this.row.set(row);
    this.current.set(row.quantity);
  }

  protected save(): void {
    const variant = this.row();
    if (this.pending() || this.superseded() || !variant) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    this.form.controls.change.updateValueAndValidity();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const { change, note } = this.form.getRawValue();
    const sent = {
      quantityChange: signedNumber(change)!,
      note: note.trim(),
      clientRequestId: this.requestId,
    };
    this.api.adjust(variant.variantId, sent).subscribe({
      next: (movement) => {
        // The answer to a repeated request is the first movement. If the fields were changed since,
        // what is on screen was not saved, and saying "saved" would be wrong.
        if (movement.quantityChange !== sent.quantityChange || movement.note !== sent.note) {
          this.pending.set(false);
          this.superseded.set(true);
          this.failure.set('admin.inventory.earlierSaved');
          return;
        }
        this.toasts.show('admin.inventory.saved');
        this.modal.close(true);
      },
      error: (error: unknown) => {
        this.pending.set(false);
        if (error instanceof ApiError && error.code === 'insufficient_stock') {
          this.failure.set('admin.inventory.insufficient');
          this.refresh(variant.variantId);
          return;
        }
        this.failure.set(applyCatalogError(this.form, error));
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }

  /** Someone else took stock in the meantime: show what there is now. */
  private refresh(variantId: number): void {
    this.api.movements(variantId, 1, 1).subscribe({
      next: (page) => {
        this.current.set(page.items[0]?.quantityAfter ?? 0);
        this.form.controls.change.updateValueAndValidity();
      },
      // The message already says what happened; the figure stays as it was.
      error: () => undefined,
    });
  }

  private checkChange(control: AbstractControl): ValidationErrors | null {
    const text = String(control.value);
    if (!text.trim()) {
      return { required: true };
    }
    const change = signedNumber(text);
    if (change === null || change === 0 || Math.abs(change) > MOST) {
      return { problem: { code: 'signed_number' } };
    }
    return this.current() + change < 0 ? { problem: { code: 'below_zero' } } : null;
  }
}
