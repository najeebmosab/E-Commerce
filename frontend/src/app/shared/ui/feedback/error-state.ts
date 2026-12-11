import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { EmptyState } from './empty-state';

/**
 * Something could not be loaded: what failed, and "Try again". Server messages are never shown; the
 * reference number lets support find the request.
 */
@Component({
  selector: 'app-error-state',
  imports: [TranslatePipe, EmptyState],
  template: `
    <app-empty-state
      class="danger"
      icon="bi-exclamation-circle"
      [heading]="heading()"
      [text]="text()"
    >
      @if (reference(); as id) {
        <p class="small mb-0">
          {{ 'common.ui.reference' | translate }} <bdi dir="ltr">{{ id }}</bdi>
        </p>
      }
      <button type="button" class="btn btn-primary" (click)="retry.emit()">
        <i class="bi bi-arrow-clockwise" aria-hidden="true"></i>
        {{ 'common.ui.retry' | translate }}
      </button>
    </app-empty-state>
  `,
  host: { class: 'd-block', role: 'alert' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorState {
  /** Translation keys. */
  readonly heading = input('common.ui.error.title');
  readonly text = input('common.ui.error.text');
  readonly reference = input<string | null>(null);
  readonly retry = output<void>();
}
