import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { landingUrl } from '../../core/auth/return-url';
import { LanguageService } from '../../core/i18n/language.service';
import { FormField } from '../../shared/ui/form-field';
import { Failure, applyServerError, focusFirstInvalid, rules, textControl } from './auth-forms';
import { AuthShell } from './auth-shell';
import { FormAlert } from './form-alert';

@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, AuthShell, FormAlert, FormField],
  template: `
    <app-auth-shell>
      <h1>{{ 'auth.register.heading' | translate }}</h1>
      <app-form-alert [failure]="failure()" />
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-form-field
          name="fullName"
          label="auth.fullName"
          autocomplete="name"
          [control]="form.controls.fullName"
        />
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
          autocomplete="new-password"
          hint="auth.passwordRule"
          [control]="form.controls.password"
        />
        <button class="btn btn-primary w-100 mt-2" type="submit" [disabled]="pending()">
          @if (pending()) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          }
          {{ (pending() ? 'auth.register.working' : 'auth.register.submit') | translate }}
        </button>
      </form>
      <p class="switch-view">
        {{ 'auth.register.haveAccount' | translate }}
        <a routerLink="/sign-in" queryParamsHandling="preserve" class="text-link">{{
          'auth.signIn.submit' | translate
        }}</a>
      </p>
    </app-auth-shell>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly returnUrl = inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');

  protected readonly pending = signal(false);
  protected readonly failure = signal<Failure | null>(null);
  protected readonly form = new FormGroup({
    fullName: textControl(...rules.fullName),
    email: textControl(...rules.email),
    password: textControl(...rules.newPassword),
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
    const { fullName, email, password } = this.form.getRawValue();
    this.auth
      .register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        language: this.language.current().code,
      })
      .subscribe({
        next: ({ user }) => void this.router.navigateByUrl(landingUrl(this.returnUrl, user.role)),
        error: (error: unknown) => {
          this.pending.set(false);
          this.failure.set(applyServerError(this.form, error));
          focusFirstInvalid(this.host.nativeElement);
        },
      });
  }
}
