import { FormGroup } from '@angular/forms';
import { ApiError } from '../../core/api/api-error';

const KNOWN = ['rate_limited', 'network_error', 'not_found'];

/**
 * Puts the server's field problems on the matching controls. Returns null if each has a field to stand
 * under, otherwise the key of a message for the whole form. Server text is never shown.
 */
export function applyFormError(form: FormGroup, error: unknown): string | null {
  const code = error instanceof ApiError ? error.code : '';
  if (error instanceof ApiError && code === 'validation_failed') {
    let lost = 0;
    let placed = 0;
    for (const [field, problems] of Object.entries(error.fields)) {
      const control = form.controls[field];
      if (control && problems.length) {
        control.markAsTouched();
        control.setErrors({ server: problems[0] });
        placed++;
      } else {
        lost++;
      }
    }
    if (placed && !lost) {
      return null;
    }
  }
  return KNOWN.includes(code) ? `auth.accountFailure.${code}` : 'auth.accountFailure.unknown';
}
