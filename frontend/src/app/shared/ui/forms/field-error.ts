import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { FieldProblem } from './field-state';

/** The message under a field. The control points at it with aria-describedby. */
@Component({
  selector: 'app-field-error',
  imports: [TranslatePipe],
  template: `
    <i class="bi bi-exclamation-circle" aria-hidden="true"></i>
    <span>{{ 'common.field.' + problem().code | translate: problem().params }}</span>
  `,
  host: { class: 'invalid-feedback d-flex align-items-start gap-2' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldError {
  readonly problem = input.required<FieldProblem>();
}
