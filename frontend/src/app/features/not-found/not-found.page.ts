import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ResultScreen } from '../../shared/ui/feedback/result-screen';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, TranslatePipe, ResultScreen],
  template: `
    <app-result-screen
      class="py-4"
      kind="info"
      heading="common.notFound.title"
      text="common.notFound.text"
    >
      <a class="btn btn-primary" routerLink="/">{{ 'common.notFound.home' | translate }}</a>
    </app-result-screen>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {}
