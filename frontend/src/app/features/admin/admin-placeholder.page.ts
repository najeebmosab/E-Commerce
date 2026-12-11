import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { StatusChip } from '../../shared/ui/display/status-chip';
import { SignOutButton } from '../../shared/ui/sign-out-button';

@Component({
  selector: 'app-admin-placeholder-page',
  imports: [RouterLink, TranslatePipe, SignOutButton, StatusChip],
  template: `
    <h1 class="page-title mb-3">{{ 'admin.heading' | translate }}</h1>
    <div class="panel tessel col-lg-8">
      <p>
        <app-status-chip tone="warn" label="admin.developmentOnly" />
      </p>
      <p>{{ 'admin.notice' | translate }}</p>
      @if (auth.user(); as user) {
        <p class="mb-3 signed-in">
          {{ 'admin.signedInAs' | translate }} <bdi data-testid="admin-user">{{ user.email }}</bdi>
        </p>
      }
      <div class="d-flex flex-wrap gap-2">
        <a class="btn btn-outline-secondary" routerLink="/">{{
          'admin.backToStore' | translate
        }}</a>
        <app-sign-out-button />
      </div>
    </div>
  `,
  // Not Bootstrap's .text-break: its right-to-left stylesheet leaves that class out.
  styles: `
    .signed-in {
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPlaceholderPage {
  protected readonly auth = inject(AuthService);
}
