import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, TranslatePipe],
  template: `
    <main class="wrap py-5 text-center">
      <h1>{{ 'common.notFound.title' | translate }}</h1>
      <p class="my-3">{{ 'common.notFound.text' | translate }}</p>
      <a class="btn btn-primary" routerLink="/">{{ 'common.notFound.home' | translate }}</a>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {}
