import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ResultMessage } from './result-message';

@Component({
  selector: 'app-unauthorized-page',
  imports: [RouterLink, TranslatePipe, ResultMessage],
  template: `
    <div class="auth-narrow">
      <app-result-message
        kind="danger"
        heading="auth.unauthorized.heading"
        text="auth.unauthorized.text"
      >
        <a routerLink="/" class="btn btn-primary w-100">{{ 'common.notFound.home' | translate }}</a>
      </app-result-message>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnauthorizedPage {}
