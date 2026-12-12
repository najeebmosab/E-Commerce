import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { SheetFrame } from './sheet-frame';

export interface Confirmation {
  /** Translation keys. */
  title: string;
  /** What will happen if the visitor goes ahead. */
  message: string;
  /** Named after the action ("Delete address"), not "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  /** Something that cannot be taken back gets the red button. */
  destructive?: boolean;
  /** Nothing to decide: the dialog only explains, with the one button. */
  acknowledge?: boolean;
  params?: Record<string, string | number>;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [TranslatePipe, SheetFrame],
  template: `
    @if (options(); as o) {
      <app-sheet-frame [title]="o.title" [titleId]="titleId" (closed)="modal.dismiss()">
        <p class="mb-0">{{ o.message | translate: o.params }}</p>
        @if (!o.acknowledge) {
          <!-- The safe choice has focus first, so that Enter alone never destroys anything. -->
          <button
            sheetActions
            ngbAutofocus
            type="button"
            class="btn btn-outline-secondary"
            data-choice="cancel"
            (click)="modal.dismiss()"
          >
            {{ o.cancelLabel ?? 'common.cancel' | translate }}
          </button>
        }
        <button
          sheetActions
          type="button"
          class="btn"
          data-choice="confirm"
          [class.btn-danger]="o.destructive"
          [class.btn-primary]="!o.destructive"
          (click)="modal.close()"
        >
          {{ o.confirmLabel | translate }}
        </button>
      </app-sheet-frame>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly options = signal<Confirmation | null>(null);
  readonly titleId = 'confirm-title';
  protected readonly modal = inject(NgbActiveModal);
}
