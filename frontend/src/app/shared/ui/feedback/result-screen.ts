import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  input,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Tone } from './notice';

const ICONS: Record<Tone, string> = {
  ok: 'bi-check-lg',
  info: 'bi-info-lg',
  warn: 'bi-exclamation-triangle',
  danger: 'bi-exclamation-lg',
};

/** The outcome of a step: an icon, a heading, an explanation and what to do next (the content). */
@Component({
  selector: 'app-result-screen',
  imports: [TranslatePipe],
  template: `
    <span class="mark" [class]="kind()" aria-hidden="true">
      <i class="bi" [class]="icon()"></i>
    </span>
    <h1 #title tabindex="-1">{{ heading() | translate }}</h1>
    <p>{{ text() | translate }}</p>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: var(--space-3);
      max-width: 34rem;
      margin-inline: auto;
      padding-block-start: var(--space-2);
      text-align: center;
    }
    .mark {
      display: grid;
      place-items: center;
      width: 5rem;
      height: 5rem;
      font-size: 2.25rem;
      border-radius: var(--r-s);
      border-start-start-radius: var(--r-l);
      border-end-end-radius: var(--r-l);
      background: var(--brand-soft);
      color: var(--brand-text);
    }
    .mark.ok {
      background: var(--ok-soft);
      color: var(--ok);
    }
    .mark.warn {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .mark.danger {
      background: var(--danger-soft);
      color: var(--danger);
    }
    h1 {
      margin: 0;
      font-size: var(--fs-3xl);
      font-weight: var(--fw-heavy);
    }
    /* The heading is focused so that it is read out. It is not a control, so it gets no ring. */
    h1:focus-visible {
      outline: none;
    }
    p {
      margin: 0;
      color: var(--ink-2);
    }
    .actions {
      display: grid;
      gap: 0.625rem;
      width: 100%;
      max-width: 24rem;
    }
    .actions:empty {
      display: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultScreen {
  readonly kind = input.required<Tone>();
  /** Translation keys. */
  readonly heading = input.required<string>();
  readonly text = input.required<string>();
  /** Off only where the screen is a sample among other things, as in the component gallery. */
  readonly takeFocus = input(true);

  protected readonly icon = computed(() => ICONS[this.kind()]);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  constructor() {
    // Whatever was here before is gone, so the keyboard and screen reader move to the new heading.
    afterNextRender(() => {
      if (this.takeFocus()) {
        this.title().nativeElement.focus();
      }
    });
  }
}
