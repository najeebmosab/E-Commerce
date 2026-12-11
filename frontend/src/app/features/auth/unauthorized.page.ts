import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ResultScreen } from '../../shared/ui/feedback/result-screen';

@Component({
  selector: 'app-unauthorized-page',
  imports: [RouterLink, TranslatePipe, ResultScreen],
  template: `
    <div class="auth-narrow">
      <app-result-screen
        kind="danger"
        heading="auth.unauthorized.heading"
        text="auth.unauthorized.text"
      >
        <a routerLink="/" class="btn btn-primary w-100">{{ 'common.notFound.home' | translate }}</a>
      </app-result-screen>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnauthorizedPage {}
