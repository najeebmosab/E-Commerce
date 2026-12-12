import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ResultScreen } from '../../shared/ui/feedback/result-screen';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { FormField } from '../../shared/ui/form-field';
import { Failure, applyServerError, focusFirstInvalid, rules, textControl } from './auth-forms';
import { AuthShell } from './auth-shell';
import { FormAlert } from './form-alert';

@Component({
  selector: 'app-forgot-password-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    AuthShell,
    FormAlert,
    FormField,
    ResultScreen,
  ],
  template: `
    <app-auth-shell>
      @if (sent()) {
        <app-result-screen kind="ok" heading="auth.forgot.sentHeading" text="auth.forgot.sentText">
          <a routerLink="/sign-in" class="btn btn-primary w-100">{{
            'auth.backToSignIn' | translate
          }}</a>
        </app-result-screen>
      } @else {
        <h1>{{ 'auth.forgot.heading' | translate }}</h1>
        <p>{{ 'auth.forgot.text' | translate }}</p>
        <app-form-alert [failure]="failure()" />
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-form-field
            name="email"
            label="auth.email"
            type="email"
            autocomplete="username"
            [control]="form.controls.email"
          />
          <button class="btn btn-primary w-100" type="submit" [disabled]="pending()">
            @if (pending()) {
              <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
            }
            {{ (pending() ? 'auth.forgot.working' : 'auth.forgot.submit') | translate }}
          </button>
        </form>
        <p class="switch-view">
          <a routerLink="/sign-in" class="text-link">{{ 'auth.backToSignIn' | translate }}</a>
        </p>
      }
    </app-auth-shell>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly language = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly pending = signal(false);
  protected readonly sent = signal(false);
  protected readonly failure = signal<Failure | null>(null);
  protected readonly form = new FormGroup({ email: textControl(...rules.email) });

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
    this.auth
      .forgotPassword(this.form.controls.email.value.trim(), this.language.current().code)
      .subscribe({
        next: () => this.sent.set(true),
        error: (error: unknown) => {
          this.pending.set(false);
          this.failure.set(applyServerError(this.form, error));
        },
      });
  }
}
