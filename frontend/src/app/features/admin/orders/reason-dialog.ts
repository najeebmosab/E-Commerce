import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { Notice } from '../../../shared/ui/feedback/notice';
import { FormField } from '../../../shared/ui/form-field';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';

export const REASON_TITLE_ID = 'reason-dialog-title';

export interface ReasonOptions {
  /** Translation keys. */
  title: string;
  message: string;
  label: string;
  confirmLabel: string;
  required: boolean;
  destructive?: boolean;
  params?: Record<string, string | number>;
}

/** Asks for a few words before an action that is written to the order's history. Closes with the text. */
@Component({
  selector: 'app-reason-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, FormField, Notice],
  template: `
    @if (options(); as o) {
      <app-sheet-frame [title]="o.title" [titleId]="titleId" (closed)="modal.dismiss()">
        <p>{{ o.message | translate: o.params }}</p>
        @if (failure()) {
          <app-notice kind="danger">{{ failure()! | translate }}</app-notice>
        }
        <form id="reason-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-form-field
            name="reason"
            [label]="o.label"
            type="textarea"
            [optional]="!o.required"
            [control]="reason"
          />
        </form>
        <button sheetActions type="button" class="btn btn-outline-secondary" (click)="modal.dismiss()">
          {{ 'common.cancel' | translate }}
        </button>
        <button
          sheetActions
          type="submit"
          form="reason-form"
          class="btn"
          [class.btn-danger]="o.destructive"
          [class.btn-primary]="!o.destructive"
        >
          {{ o.confirmLabel | translate }}
        </button>
      </app-sheet-frame>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReasonDialog {
  protected readonly modal = inject(NgbActiveModal);
  readonly titleId = REASON_TITLE_ID;
  protected readonly options = signal<ReasonOptions | null>(null);
  protected readonly failure = signal<string | null>(null);
  protected readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(500)],
  });
  protected readonly form = new FormGroup({ reason: this.reason });

  start(options: ReasonOptions): void {
    this.options.set(options);
    this.reason.setValidators(
      options.required
        ? [Validators.required, Validators.maxLength(500), (c) => (c.value.trim() ? null : { required: true })]
        : [Validators.maxLength(500)],
    );
  }

  protected submit(): void {
    this.reason.markAsTouched();
    this.reason.updateValueAndValidity();
    if (this.reason.invalid) {
      return;
    }
    this.modal.close(this.reason.value.trim());
  }
}
