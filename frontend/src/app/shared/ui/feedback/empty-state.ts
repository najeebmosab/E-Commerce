import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** Says what is missing and offers the next step (project it as content). */
@Component({
  selector: 'app-empty-state',
  imports: [TranslatePipe],
  template: `
    <span class="mark" aria-hidden="true"><i class="bi" [class]="icon()"></i></span>
    <h2>{{ heading() | translate }}</h2>
    @if (text(); as body) {
      <p>{{ body | translate }}</p>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: 0.625rem;
      padding-block: var(--space-10);
      text-align: center;
    }
    .mark {
      display: grid;
      place-items: center;
      width: 5rem;
      height: 5rem;
      margin-block-end: var(--space-2);
      background: var(--brand-soft);
      color: var(--brand-text);
      font-size: 2rem;
      border-radius: var(--r-s);
      border-start-start-radius: var(--r-l);
      border-end-end-radius: var(--r-l);
    }
    :host(.danger) .mark {
      background: var(--danger-soft);
      color: var(--danger);
    }
    h2 {
      margin: 0;
      font-size: 1.375rem;
    }
    p {
      max-width: 28rem;
      margin: 0;
      color: var(--muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
  readonly icon = input('bi-inbox');
  /** Translation keys. */
  readonly heading = input.required<string>();
  readonly text = input<string | null>(null);
}
