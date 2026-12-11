import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export type Tone = 'ok' | 'info' | 'warn' | 'danger';

export const TONE_ICONS: Record<Tone, string> = {
  ok: 'bi-check-circle',
  info: 'bi-info-circle',
  warn: 'bi-exclamation-triangle',
  danger: 'bi-exclamation-circle',
};

/**
 * A message that stays on the page. The tone is carried by an icon and by words for screen readers,
 * not by colour alone. Project the body as content, and an action with the `noticeAction` attribute.
 */
@Component({
  selector: 'app-notice',
  imports: [TranslatePipe],
  template: `
    <i class="bi sign" [class]="icon()" aria-hidden="true"></i>
    <div class="text">
      <span class="visually-hidden">{{ 'common.ui.tone.' + kind() | translate }}: </span>
      @if (heading(); as title) {
        <b>{{ title | translate }}</b>
      }
      <ng-content />
    </div>
    <ng-content select="[noticeAction]" />
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: start;
      gap: var(--space-1) var(--space-3);
      margin-block-end: var(--space-4);
      padding: 0.875rem var(--space-4);
      background: var(--brand-soft);
      color: var(--ink);
      border-radius: var(--r-s);
      border-start-start-radius: var(--r-l);
      border-end-end-radius: var(--r-l);
      overflow-wrap: anywhere;
    }
    :host(.ok) {
      background: var(--ok-soft);
    }
    :host(.warn) {
      background: var(--warn-soft);
    }
    :host(.danger) {
      background: var(--danger-soft);
    }
    .sign {
      color: var(--brand-text);
      font-size: var(--fs-l);
    }
    :host(.ok) .sign {
      color: var(--ok);
    }
    :host(.warn) .sign {
      color: var(--warn);
    }
    :host(.danger) .sign {
      color: var(--danger);
    }
    b {
      display: block;
      line-height: var(--lh-snug);
    }
    ::ng-deep [noticeAction] {
      grid-column: 1 / -1;
      justify-self: start;
      margin-block-start: var(--space-2);
    }
    @media (min-width: 40em) {
      :host {
        grid-template-columns: auto minmax(0, 1fr) auto;
      }
      ::ng-deep [noticeAction] {
        grid-column: auto;
        align-self: center;
        margin: 0;
      }
    }
  `,
  host: {
    '[class]': 'kind()',
    '[attr.role]': "kind() === 'danger' ? 'alert' : 'status'",
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Notice {
  readonly kind = input<Tone>('info');
  /** Translation key. */
  readonly heading = input<string | null>(null);

  protected readonly icon = computed(() => TONE_ICONS[this.kind()]);
}
