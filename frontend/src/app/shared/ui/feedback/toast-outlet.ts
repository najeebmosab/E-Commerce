import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Toast, ToastService } from '../../../core/notifications/toast.service';

/**
 * Where toasts appear, above the phone tab bar. The two live regions exist before any message, so
 * that screen readers announce what is put into them: errors at once, the rest politely.
 */
@Component({
  selector: 'app-toast-outlet',
  imports: [TranslatePipe],
  template: `
    @for (region of regions(); track region.live) {
      <div [attr.aria-live]="region.live">
        @for (toast of region.toasts; track toast.id) {
          <div class="toast show" [class.danger]="toast.kind === 'danger'" data-testid="toast">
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
              (click)="toasts.dismiss(toast.id)"
            >
              <i class="bi bi-x-lg" aria-hidden="true"></i>
            </button>
          </div>
        }
      </div>
    }
  `,
  styleUrl: './toast-outlet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastOutlet {
  protected readonly toasts = inject(ToastService);

  protected readonly regions = computed(() => {
    const all = this.toasts.toasts();
    return [
      { live: 'polite', toasts: all.filter((t) => t.kind !== 'danger') },
      { live: 'assertive', toasts: all.filter((t) => t.kind === 'danger') },
    ];
  });

  protected run(toast: Toast): void {
    toast.action?.run();
    this.toasts.dismiss(toast.id);
  }
}
