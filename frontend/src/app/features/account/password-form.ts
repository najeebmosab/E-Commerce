import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { AbstractControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountApi } from '../../core/account/account.api';
import { ApiError } from '../../core/api/api-error';
import { ToastService } from '../../core/notifications/toast.service';
import { Notice } from '../../shared/ui/feedback/notice';
import { FormField } from '../../shared/ui/form-field';
import { focusFirstInvalid, rules, textControl } from '../auth/auth-forms';
import { applyFormError } from './account-errors';

const matches = (repeat: AbstractControl): ValidationErrors | null => {
  const wanted = repeat.parent?.get('newPassword')?.value;
  return repeat.value && repeat.value !== wanted ? { mismatch: true } : null;
};

/** Changes the password. The server ends the other sessions; this one stays. */
@Component({
  selector: 'app-password-form',
  imports: [ReactiveFormsModule, TranslatePipe, FormField, Notice],
  template: `
    <div class="panel tessel col-lg-7">
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form [formGroup]="form" (ngSubmit)="save()" novalidate data-testid="password-form">
        <app-form-field
          name="currentPassword"
          label="auth.profile.currentPassword"
          type="password"
          autocomplete="current-password"
          [control]="form.controls.currentPassword"
        />
        <app-form-field
          name="newPassword"
          label="auth.newPassword"
          type="password"
          autocomplete="new-password"
          hint="auth.passwordRule"
          [control]="form.controls.newPassword"
        />
        <app-form-field
          name="repeatPassword"
          label="auth.repeatPassword"
          type="password"
          autocomplete="new-password"
          [control]="form.controls.repeatPassword"
        />
        <button class="btn btn-primary" type="submit" [disabled]="pending()">
          {{ 'auth.profile.changePassword' | translate }}
        </button>
      </form>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordForm {
  private readonly api = inject(AccountApi);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    currentPassword: textControl(...rules.existingPassword),
    newPassword: textControl(...rules.newPassword),
    repeatPassword: textControl(...rules.existingPassword, matches),
  });

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    // The other field may have changed since this one was checked.
    this.form.controls.repeatPassword.updateValueAndValidity();
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.api.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.pending.set(false);
        this.form.reset();
        this.toasts.show('auth.profile.passwordChanged');
      },
      error: (error: unknown) => {
        this.pending.set(false);
        if (error instanceof ApiError && error.code === 'password_incorrect') {
          const current = this.form.controls.currentPassword;
          current.markAsTouched();
          current.setErrors({ server: { code: 'password_incorrect' } });
        } else {
          this.failure.set(applyFormError(this.form, error));
        }
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }
}
