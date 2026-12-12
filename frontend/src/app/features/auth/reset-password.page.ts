import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { AbstractControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ResultScreen } from '../../shared/ui/feedback/result-screen';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { FormField } from '../../shared/ui/form-field';
import { Failure, applyServerError, focusFirstInvalid, rules, textControl } from './auth-forms';
import { AuthShell } from './auth-shell';
import { FormAlert } from './form-alert';

@Component({
  selector: 'app-reset-password-page',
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
      @switch (state()) {
        @case ('done') {
          <app-result-screen kind="ok" heading="auth.reset.doneHeading" text="auth.reset.doneText">
            <a routerLink="/sign-in" class="btn btn-primary w-100">{{
              'auth.signIn.submit' | translate
            }}</a>
          </app-result-screen>
        }
        @case ('expired') {
          <app-result-screen
            kind="danger"
            heading="auth.reset.expiredHeading"
            text="auth.reset.expiredText"
          >
            <a routerLink="/forgot-password" class="btn btn-primary w-100">{{
              'auth.reset.newLink' | translate
            }}</a>
          </app-result-screen>
        }
        @default {
          <h1>{{ 'auth.reset.heading' | translate }}</h1>
          <app-form-alert [failure]="failure()" />
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <!-- Not for people: it tells a password manager which account the new password is for. -->
            <input
              class="visually-hidden"
              type="email"
              name="username"
              autocomplete="username"
              tabindex="-1"
              aria-hidden="true"
              readonly
              [value]="email"
            />
            <app-form-field
              name="password"
              label="auth.newPassword"
              type="password"
              autocomplete="new-password"
              hint="auth.passwordRule"
              [control]="form.controls.password"
            />
            <app-form-field
              name="again"
              label="auth.repeatPassword"
              type="password"
              autocomplete="new-password"
              [control]="form.controls.again"
            />
            <button class="btn btn-primary w-100 mt-2" type="submit" [disabled]="pending()">
              @if (pending()) {
                <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
              }
              {{ (pending() ? 'auth.reset.working' : 'auth.reset.submit') | translate }}
            </button>
          </form>
        }
      }
    </app-auth-shell>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly email = this.query.get('email');
  private readonly token = this.query.get('token');

  protected readonly state = signal<'form' | 'done' | 'expired'>(
    this.email && this.token ? 'form' : 'expired',
  );
  protected readonly pending = signal(false);
  protected readonly failure = signal<Failure | null>(null);
  protected readonly form = new FormGroup({
    password: textControl(...rules.newPassword),
    again: textControl(Validators.required, (control: AbstractControl) =>
      control.value === control.parent?.get('password')?.value ? null : { mismatch: true },
    ),
  });

  constructor() {
    // The token is a key to the account: take it out of the address bar and history, and never
    // pass this address on as a referrer.
    inject(Location).replaceState('/reset-password');
    const meta = inject(Meta);
    const tag = meta.addTag({ name: 'referrer', content: 'no-referrer' });
    inject(DestroyRef).onDestroy(() => tag && meta.removeTagElement(tag));
    this.form.controls.password.valueChanges.subscribe(() =>
      this.form.controls.again.updateValueAndValidity(),
    );
  }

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
    this.auth.resetPassword(this.email!, this.token!, this.form.controls.password.value).subscribe({
      next: () => this.state.set('done'),
      error: (error: unknown) => {
        this.pending.set(false);
        if (error instanceof ApiError && error.code === 'reset_token_invalid') {
          this.state.set('expired');
          return;
        }
        this.failure.set(applyServerError(this.form, error));
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }
}
