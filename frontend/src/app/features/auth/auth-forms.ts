import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { ApiError } from '../../core/api/api-error';

// The same rules the server applies, so that most mistakes are shown before sending.
/** One @, something on both sides and a dot in the domain, as on the server. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const PASSWORD_MIN = 8;

export function textControl(...validators: ValidatorFn[]): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators });
}

export const rules = {
  email: [Validators.required, Validators.pattern(EMAIL), Validators.maxLength(256)],
  // A name of only spaces counts as missing.
  fullName: [
    (control: { value: string }) => (control.value.trim() ? null : { required: true }),
    Validators.maxLength(100),
  ] as ValidatorFn[],
  existingPassword: [Validators.required, Validators.maxLength(128)],
  newPassword: [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(128)],
};

/** A problem that concerns the whole form rather than one field. */
export interface Failure {
  title: string;
  traceId?: string | null;
}

const KNOWN = [
  'invalid_credentials',
  'account_deactivated',
  'rate_limited',
  'network_error',
] as const;

/**
 * Puts the server's field problems on the matching controls, and returns a message for the form if
 * the problem is not about a field. Server text is never shown; the code is translated.
 */
export function applyServerError(form: FormGroup, error: unknown): Failure | null {
  if (!(error instanceof ApiError)) {
    return { title: 'auth.failure.unknown' };
  }

  if (error.code === 'duplicate_email' && form.controls['email']) {
    setServerError(form.controls['email'] as FormControl, { code: 'already_used' });
    return null;
  }

  if (error.code === 'validation_failed') {
    let applied = false;
    for (const [field, problems] of Object.entries(error.fields)) {
      // The reset form calls the field "password"; the API calls it "newPassword".
      const control =
        form.controls[field] ?? (field === 'newPassword' ? form.controls['password'] : null);
      if (control && problems.length) {
        setServerError(control as FormControl, problems[0]);
        applied = true;
      }
    }
    if (applied) {
      return null;
    }
  }

  const known = KNOWN.find((code) => code === error.code);
  return known
    ? { title: `auth.failure.${known}` }
    : { title: 'auth.failure.unknown', traceId: error.traceId };
}

function setServerError(control: FormControl, problem: object): void {
  control.markAsTouched();
  control.setErrors({ server: problem });
}

/** Moves the keyboard to the first field that needs attention. */
export function focusFirstInvalid(host: HTMLElement): void {
  // After the error texts have been rendered.
  setTimeout(() => host.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}
