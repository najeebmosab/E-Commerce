import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { landingUrl } from '../../core/auth/return-url';
import { Notice } from '../../shared/ui/feedback/notice';
import { FormField } from '../../shared/ui/form-field';
import { Failure, applyServerError, focusFirstInvalid, rules, textControl } from './auth-forms';
import { AuthShell } from './auth-shell';
import { FormAlert } from './form-alert';

@Component({
  selector: 'app-sign-in-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    AuthShell,
    FormAlert,
    FormField,
    Notice,
  ],
  template: `
    <app-auth-shell>
      <h1>{{ 'auth.signIn.heading' | translate }}</h1>
      @if (reason === 'expired') {
        <app-notice>{{ 'auth.signIn.expired' | translate }}</app-notice>
      } @else if (returnUrl) {
        <app-notice>{{ 'auth.signIn.required' | translate }}</app-notice>
      }
      <app-form-alert [failure]="failure()" />
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-form-field
          name="email"
          label="auth.email"
          type="email"
          autocomplete="username"
          [control]="form.controls.email"
        />
        <app-form-field
          name="password"
          label="auth.password"
          type="password"
          autocomplete="current-password"
          [control]="form.controls.password"
        />
        <p>
          <a routerLink="/forgot-password" class="text-link">{{
            'auth.signIn.forgot' | translate
          }}</a>
        </p>
        <button class="btn btn-primary w-100" type="submit" [disabled]="pending()">
          @if (pending()) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          }
          {{ (pending() ? 'auth.signIn.working' : 'auth.signIn.submit') | translate }}
        </button>
      </form>
      <p class="switch-view">
        {{ 'auth.signIn.noAccount' | translate }}
        <a routerLink="/register" queryParamsHandling="preserve" class="text-link">{{
          'auth.signIn.create' | translate
        }}</a>
      </p>
    </app-auth-shell>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly returnUrl = this.query.get('returnUrl');
  protected readonly reason = this.query.get('reason');
  protected readonly pending = signal(false);
  // If the session could not be restored, say why the visitor is being asked to sign in.
  protected readonly failure = signal<Failure | null>(
    this.auth.unreachable() ? { title: 'auth.failure.network_error' } : null,
  );
  protected readonly form = new FormGroup({
    email: textControl(...rules.email),
    password: textControl(...rules.existingPassword),
  });

  protected submit(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: ({ user }) => void this.router.navigateByUrl(landingUrl(this.returnUrl, user.role)),
      error: (error: unknown) => {
        this.pending.set(false);
        this.failure.set(applyServerError(this.form, error));
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }
}
