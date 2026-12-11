import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { SignOutButton } from '../../shared/ui/sign-out-button';

/** Who is signed in. Editing the profile and addresses belongs to a later stage. */
@Component({
  selector: 'app-profile-page',
  imports: [RouterLink, TranslatePipe, SignOutButton],
  template: `
    <h1 class="h2 mb-3">{{ 'auth.profile.heading' | translate }}</h1>
    @if (auth.user(); as user) {
      <div class="panel tessel col-lg-7">
        <dl class="account mb-3">
          <dt>{{ 'auth.fullName' | translate }}</dt>
          <dd>
            <bdi data-testid="profile-name">{{ user.fullName }}</bdi>
          </dd>
          <dt>{{ 'auth.email' | translate }}</dt>
          <dd>
            <bdi data-testid="profile-email">{{ user.email }}</bdi>
          </dd>
          <dt>{{ 'auth.profile.role' | translate }}</dt>
          <dd>
            <span class="chip chip-brand" data-testid="profile-role">{{
              'auth.role.' + user.role | translate
            }}</span>
          </dd>
        </dl>
        <div class="d-flex flex-wrap gap-2">
          @if (auth.isAdmin()) {
            <a routerLink="/admin" class="btn btn-primary">{{
              'storefront.nav.admin' | translate
            }}</a>
          }
          <app-sign-out-button />
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  protected readonly auth = inject(AuthService);

  constructor() {
    // What is already known is shown; a failure here changes nothing on screen, and an ended
    // session is handled by the interceptor.
    this.auth
      .reload()
      .pipe(takeUntilDestroyed())
      .subscribe({ error: () => undefined });
  }
}
