import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Failure } from './auth-forms';

/** Announces a failed submission. The live region exists before the message, so it is read out. */
@Component({
  selector: 'app-form-alert',
  imports: [TranslatePipe],
  template: `
    <div role="alert">
      @if (failure(); as problem) {
        <div class="alert alert-danger">
          {{ problem.title | translate }}
          @if (problem.traceId) {
            <div class="small">
              {{ 'auth.failure.reference' | translate }} <bdi>{{ problem.traceId }}</bdi>
            </div>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormAlert {
  readonly failure = input<Failure | null>(null);
}
