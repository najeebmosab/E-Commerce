import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-admin-placeholder-page',
  imports: [RouterLink, TranslatePipe],
  template: `
    <h1 class="h2 mb-3">{{ 'admin.heading' | translate }}</h1>
    <div class="panel tessel col-lg-8">
      <p>
        <span class="chip chip-warn">{{ 'admin.developmentOnly' | translate }}</span>
      </p>
      <p class="mb-3">{{ 'admin.notice' | translate }}</p>
      <a class="btn btn-outline-secondary" routerLink="/">{{ 'admin.backToStore' | translate }}</a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPlaceholderPage {}
