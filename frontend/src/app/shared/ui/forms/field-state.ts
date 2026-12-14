import { ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';

export interface FieldProblem {
  code: string;
  params?: Record<string, number>;
}

/** The first thing wrong with a control that the visitor has touched, as a translatable code. */
export function problemOf(control: AbstractControl): FieldProblem | null {
  const { errors, touched } = control;
  if (!errors || !touched) {
    return null;
  }
  // A problem that already names its message: from the server, or from a validator of its own.
  if (errors['server'] || errors['problem']) {
    return (errors['server'] ?? errors['problem']) as FieldProblem;
  }
  if (errors['required']) {
    return { code: 'required' };
  }
  if (errors['minlength']) {
    return {
      code: 'too_short',
      params: { min: (errors['minlength'] as { requiredLength: number }).requiredLength },
    };
  }
  if (errors['maxlength']) {
    return { code: 'too_long' };
  }
  if (errors['mismatch']) {
    return { code: 'mismatch' };
  }
  return { code: 'invalid_format' };
}

/**
 * Returns a function that redraws the component whenever the control changes. Errors can arrive from
 * the server, after the view was last checked. Call the factory in a field initialiser and the
 * returned function in ngOnInit.
 */
export function redrawOnChange(): (control: AbstractControl) => void {
  const changes = inject(ChangeDetectorRef);
  const destroyRef = inject(DestroyRef);
  return (control) =>
    control.events.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => changes.markForCheck());
}
