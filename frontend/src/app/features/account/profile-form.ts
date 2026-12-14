import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, take } from 'rxjs';
import { AccountApi } from '../../core/account/account.api';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { LANGUAGES, findLanguage } from '../../core/i18n/languages';
import { ToastService } from '../../core/notifications/toast.service';
import { Notice } from '../../shared/ui/feedback/notice';
import { FormField, SelectOption } from '../../shared/ui/form-field';
import { applyFormError } from './account-errors';
import { focusFirstInvalid, rules, textControl } from '../auth/auth-forms';

/** Name, phone and language. E-mail and role cannot be changed. */
@Component({
  selector: 'app-profile-form',
  imports: [ReactiveFormsModule, TranslatePipe, FormField, Notice],
  template: `
    @if (failure(); as message) {
      <app-notice kind="danger">{{ message | translate }}</app-notice>
    }
    <form [formGroup]="form" (ngSubmit)="save()" novalidate data-testid="profile-form">
      <app-form-field
        name="fullName"
        label="auth.fullName"
        autocomplete="name"
        [control]="form.controls.fullName"
      />
      <app-form-field
        name="phone"
        label="auth.profile.phone"
        type="tel"
        autocomplete="tel"
        [optional]="true"
        [control]="form.controls.phone"
      />
      <app-form-field
        name="language"
        label="common.language"
        type="select"
        [options]="languages"
        [control]="form.controls.language"
      />
      <button class="btn btn-primary" type="submit" [disabled]="pending()">
        {{ 'auth.profile.save' | translate }}
      </button>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileForm {
  private readonly api = inject(AccountApi);
  private readonly auth = inject(AuthService);
  private readonly language = inject(LanguageService);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly languages: SelectOption[] = LANGUAGES.map((l) => ({
    value: l.code,
    label: l.name,
  }));
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    fullName: textControl(...rules.fullName),
    phone: textControl(Validators.maxLength(30)),
    language: textControl(),
  });

  constructor() {
    // Filled once, from what the session knows; a later reload must not undo what is being typed.
    toObservable(this.auth.user)
      .pipe(filter(Boolean), take(1), takeUntilDestroyed())
      .subscribe((user) =>
        this.form.setValue({
          fullName: user.fullName,
          phone: user.phone ?? '',
          language: findLanguage(user.language).code,
        }),
      );
  }

  protected save(): void {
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
    const { fullName, phone, language } = this.form.getRawValue();
    const chosen = findLanguage(language).code;
    this.api
      .saveProfile({ fullName: fullName.trim(), phone: phone.trim() || null, language: chosen })
      .subscribe({
        next: () => {
          this.pending.set(false);
          this.language.use(chosen);
          this.toasts.show('auth.profile.saved');
          this.auth.reload().subscribe({ error: () => undefined });
        },
        error: (error: unknown) => {
          this.pending.set(false);
          this.failure.set(applyFormError(this.form, error));
          focusFirstInvalid(this.host.nativeElement);
        },
      });
  }
}
