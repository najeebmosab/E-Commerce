import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { StatusChip } from '../../shared/ui/display/status-chip';
import { TabLink, Tabs } from '../../shared/ui/display/tabs';
import { SignOutButton } from '../../shared/ui/sign-out-button';
import { AddressBook } from './address-book';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';

/** PG-S07: who is signed in, the password and, for a customer, the address book. */
@Component({
  selector: 'app-profile-page',
  imports: [
    RouterLink,
    TranslatePipe,
    SignOutButton,
    StatusChip,
    Tabs,
    AddressBook,
    PasswordForm,
    ProfileForm,
  ],
  template: `
    <h1 class="page-title mb-3">{{ 'auth.profile.heading' | translate }}</h1>
    @if (auth.user(); as user) {
      <app-tabs
        class="mb-3"
        variant="segmented"
        label="auth.profile.heading"
        [tabs]="tabs()"
      />
      @switch (tab()) {
        @case ('password') {
          <app-password-form />
        }
        @case ('addresses') {
          <app-address-book />
        }
        @default {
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
                <app-status-chip
                  tone="brand"
                  data-testid="profile-role"
                  [label]="'auth.role.' + user.role"
                />
              </dd>
            </dl>
            <app-profile-form />
            <div class="d-flex flex-wrap gap-2 mt-3">
              @if (auth.isAdmin()) {
                <a routerLink="/admin" class="btn btn-primary">{{
                  'storefront.nav.admin' | translate
                }}</a>
              }
              <app-sign-out-button />
            </div>
          </div>
        }
      }
    }
  `,
  styles: `
    app-tabs {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  protected readonly auth = inject(AuthService);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  // Administrators keep no addresses: they do not buy.
  protected readonly tabs = computed<TabLink[]>(() => [
    { label: 'auth.profile.tab.profile', link: '/profile' },
    { label: 'auth.profile.tab.password', link: '/profile', queryParams: { tab: 'password' } },
    ...(this.auth.isAdmin()
      ? []
      : [
          {
            label: 'auth.profile.tab.addresses',
            link: '/profile',
            queryParams: { tab: 'addresses' },
          },
        ]),
  ]);
  protected readonly tab = computed(() => {
    const wanted = this.query().get('tab');
    return wanted === 'password' || (wanted === 'addresses' && !this.auth.isAdmin())
      ? wanted
      : 'profile';
  });

  constructor() {
    // What is already known is shown; a failure here changes nothing on screen, and an ended
    // session is handled by the interceptor.
    this.auth
      .reload()
      .pipe(takeUntilDestroyed())
      .subscribe({ error: () => undefined });
  }
}
