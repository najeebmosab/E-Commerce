import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';
import { Skeleton, SkeletonKind } from './skeleton';

/**
 * Shows the right thing for data that comes from the server: the outline while loading, the error
 * with a retry, the empty message, or the content. An action for the empty case is projected with
 * the `emptyAction` attribute.
 */
@Component({
  selector: 'app-resource-state',
  imports: [EmptyState, ErrorState, Skeleton],
  template: `
    @switch (state()) {
      @case ('loading') {
        <app-skeleton [kind]="skeleton()" />
      }
      @case ('error') {
        <app-error-state [reference]="reference()" (retry)="retry.emit()" />
      }
      @case ('empty') {
        <app-empty-state [icon]="emptyIcon()" [heading]="emptyHeading()" [text]="emptyText()">
          <ng-content select="[emptyAction]" />
        </app-empty-state>
      }
      @default {
        <ng-content />
      }
    }
  `,
  host: { class: 'd-block', '[attr.data-state]': 'state()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResourceState {
  readonly loading = input(false);
  readonly failed = input(false);
  readonly empty = input(false);
  readonly skeleton = input<SkeletonKind>('list');
  readonly reference = input<string | null>(null);
  readonly emptyIcon = input('bi-inbox');
  /** Translation keys. */
  readonly emptyHeading = input('common.ui.empty.title');
  readonly emptyText = input<string | null>(null);
  readonly retry = output<void>();

  /** Loading wins over a previous error, and an error over "nothing there". */
  protected readonly state = computed(() => {
    if (this.loading()) {
      return 'loading';
    }
    if (this.failed()) {
      return 'error';
    }
    return this.empty() ? 'empty' : 'content';
  });
}
