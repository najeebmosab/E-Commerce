import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Toast, ToastService } from '../../../core/notifications/toast.service';

/**
 * Where toasts appear. The page has one, above the phone tab bar, as `<app-toast-outlet>`. Every
 * dialog and side panel holds another, `<app-dialog-toasts>`: what is behind an open dialog is hidden
 * from screen readers and unreachable by keyboard, and a message floating over it would cover its
 * buttons. The two live regions exist before any message, so that screen readers announce what is
 * put into them: errors at once, the rest politely.
 */
@Component({
  selector: 'app-toast-outlet, app-dialog-toasts',
  imports: [TranslatePipe],
  template: `
    @for (region of regions(); track region.live) {
      <div [attr.aria-live]="region.live">
        @for (toast of region.toasts; track toast.id) {
          <div
            class="toast show"
            [class.danger]="toast.kind === 'danger'"
            data-testid="toast"
            (focusin)="toasts.hold(toast.id)"
            (focusout)="toasts.release(toast.id)"
          >
            <i
              class="bi"
              [class.bi-check-circle]="toast.kind === 'ok'"
              [class.bi-info-circle]="toast.kind === 'info'"
              [class.bi-exclamation-circle]="toast.kind === 'danger'"
              aria-hidden="true"
            ></i>
            <div class="message">
              {{ toast.message | translate }}
              @if (toast.reference) {
                <small
                  >{{ 'common.ui.reference' | translate }}
                  <bdi dir="ltr">{{ toast.reference }}</bdi></small
                >
              }
            </div>
            @if (toast.action; as action) {
              <button type="button" class="act" (click)="run(toast)">
                {{ action.label | translate }}
              </button>
            }
            <button
              type="button"
              class="close"
              [attr.aria-label]="'common.close' | translate"
              (click)="dismiss(toast)"
            >
              <i class="bi bi-x-lg" aria-hidden="true"></i>
            </button>
          </div>
        }
      </div>
    }
  `,
  styleUrl: './toast-outlet.scss',
  host: { '[class.in-dialog]': 'inDialog' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastOutlet {
  protected readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly inDialog = this.host.tagName === 'APP-DIALOG-TOASTS';

  protected readonly regions = computed(() => {
    const all = this.toasts.draws(this) ? this.toasts.toasts() : [];
    return [
      { live: 'polite', toasts: all.filter((t) => t.kind !== 'danger') },
      { live: 'assertive', toasts: all.filter((t) => t.kind === 'danger') },
    ];
  });

  constructor() {
    inject(DestroyRef).onDestroy(this.toasts.attach(this));
  }

  protected run(toast: Toast): void {
    toast.action?.run();
    this.dismiss(toast);
  }

  protected dismiss(toast: Toast): void {
    // The button about to disappear may hold the focus, which would then fall out of the dialog.
    if (this.inDialog && this.host.contains(this.host.ownerDocument.activeElement)) {
      this.host.closest<HTMLElement>('.modal, .offcanvas')?.focus();
    }
    this.toasts.dismiss(toast.id);
  }
}
