import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ToastOutlet } from '../feedback/toast-outlet';

/**
 * The inside of every sheet and dialog: a title with a close button, a body that scrolls and,
 * optionally, actions that stay at the bottom (project them with the `sheetActions` attribute).
 */
@Component({
  selector: 'app-sheet-frame',
  imports: [TranslatePipe, ToastOutlet],
  template: `
    <div class="head">
      <h2 [id]="titleId()">{{ title() | translate }}</h2>
      <button
        type="button"
        class="icon-btn close"
        [attr.aria-label]="'common.close' | translate"
        (click)="closed.emit()"
      >
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </div>
    <div class="body"><ng-content /></div>
    <app-dialog-toasts />
    <div class="actions"><ng-content select="[sheetActions]" /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .head {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-3) var(--gutter);
    }
    h2 {
      min-width: 0;
      margin: 0;
      font-size: var(--fs-xl);
      overflow-wrap: break-word;
    }
    .body {
      min-height: 0;
      overflow: auto;
      overscroll-behavior: contain;
      padding: var(--space-1) var(--gutter) var(--space-4);
    }
    .actions {
      display: flex;
      flex: none;
      flex-wrap: wrap;
      gap: 0.625rem;
      padding: var(--space-3) var(--gutter) calc(var(--space-3) + var(--safe-b));
      border-top: 1px solid var(--line);
    }
    .actions ::ng-deep > * {
      flex: 1 1 8rem;
    }
    .actions:empty {
      display: block;
      padding: 0 0 var(--safe-b);
      border: 0;
    }
    @media (min-width: 40em) {
      .actions {
        justify-content: flex-end;
      }
      .actions ::ng-deep > * {
        flex: 0 0 auto;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetFrame {
  /** Translation key. */
  readonly title = input.required<string>();
  /** The same id as the dialog's `ariaLabelledBy`, which names the dialog. */
  readonly titleId = input.required<string>();
  readonly closed = output<void>();
}
