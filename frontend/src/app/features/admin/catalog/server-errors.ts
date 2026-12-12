import { AbstractControl } from '@angular/forms';
import { ApiError } from '../../../core/api/api-error';

/** Failures that concern the whole action and have their own words. */
const KNOWN = [
  'concurrency_conflict',
  'in_use',
  'category_depth_exceeded',
  'invalid_transition',
  'publish_requirements_not_met',
  'invalid_image',
  'file_too_large',
  'unsupported_media_type',
  'rate_limited',
  'network_error',
  'not_found',
];

/** The translation key that explains a failed catalog action. */
export function failureKey(error: unknown): string {
  return error instanceof ApiError && KNOWN.includes(error.code)
    ? `admin.failure.${error.code}`
    : 'admin.failure.unknown';
}

// The server's general field codes whose shared words speak of accounts and passwords.
const FIELD_CODES: Record<string, string> = {
  already_used: 'name_taken',
  not_allowed: 'invalid_choice',
};

/**
 * Puts the server's field problems on the matching controls. Returns null if every problem has a
 * field to stand under, otherwise the key of a message for the whole form.
 *
 * @param taken where a conflict such as a duplicate name belongs, by error code
 */
export function applyCatalogError(
  form: AbstractControl,
  error: unknown,
  taken: Record<string, { field: string; code: string }> = {},
): string | null {
  if (error instanceof ApiError) {
    const place = taken[error.code];
    if (place && setProblem(form.get(place.field), { code: place.code })) {
      return null;
    }
    if (error.code === 'validation_failed') {
      let placed = 0;
      let lost = 0;
      for (const [field, problems] of Object.entries(error.fields)) {
        const code = FIELD_CODES[problems[0].code] ?? problems[0].code;
        if (
          setProblem(form.get(field.replace(/\[(\d+)\]/g, '.$1')), {
            code,
            params: problems[0].params,
          })
        ) {
          placed++;
        } else {
          lost++;
        }
      }
      if (placed && !lost) {
        return null;
      }
    }
  }
  return failureKey(error);
}

function setProblem(control: AbstractControl | null, problem: object): boolean {
  if (!control) {
    return false;
  }
  control.markAsTouched();
  control.setErrors({ server: problem });
  return true;
}
