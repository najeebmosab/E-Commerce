import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** The outcome of a step: an icon, a heading, an explanation and what to do next. */
@Component({
  selector: 'app-result-message',
  imports: [TranslatePipe],
  template: `
    <div class="auth-message">
      <span class="result-mark" [class.ok]="kind() === 'ok'" [class.danger]="kind() === 'danger'">
        <i
          class="bi"
          [class.bi-check-lg]="kind() === 'ok'"
          [class.bi-exclamation-lg]="kind() === 'danger'"
          aria-hidden="true"
        ></i>
      </span>
      <h1 #title tabindex="-1">{{ heading() | translate }}</h1>
      <p>{{ text() | translate }}</p>
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultMessage {
  readonly kind = input.required<'ok' | 'danger'>();
  readonly heading = input.required<string>();
  readonly text = input.required<string>();

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  constructor() {
    // The form is gone, so the keyboard and screen reader move to the new heading.
    afterNextRender(() => this.title().nativeElement.focus());
  }
}
