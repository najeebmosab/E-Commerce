import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export type ChipTone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger';

/** A state in words. The colour only repeats what the words say. */
@Component({
  selector: 'app-status-chip',
  imports: [TranslatePipe],
  template: `{{ label() | translate }}`,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
      padding: 0.125rem 0.625rem;
      border-radius: var(--r-s);
      background: var(--neutral-soft);
      color: var(--ink-2);
      font-size: 0.8125rem;
      font-weight: var(--fw-semibold);
      line-height: 1.6;
    }
    :host([data-tone='brand']) {
      background: var(--brand-soft);
      color: var(--brand-text);
    }
    :host([data-tone='ok']) {
      background: var(--ok-soft);
      color: var(--ok);
    }
    :host([data-tone='warn']) {
      background: var(--warn-soft);
      color: var(--warn);
    }
    :host([data-tone='danger']) {
      background: var(--danger-soft);
      color: var(--danger);
    }
  `,
  host: { '[attr.data-tone]': 'tone()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusChip {
  /** Translation key. */
  readonly label = input.required<string>();
  readonly tone = input<ChipTone>('neutral');
}
