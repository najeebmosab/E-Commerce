import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

/** Label, input, hint and translated error, wired together for assistive technology. */
@Component({
  selector: 'app-form-field',
  imports: [ReactiveFormsModule, TranslatePipe],
  template: `
    <label class="form-label" [for]="name()">{{ label() | translate }}</label>
    <!-- E-mail and passwords are typed left to right in every language. -->
    <div class="control" [attr.dir]="type() === 'text' ? null : 'ltr'">
      <input
        class="form-control"
        [id]="name()"
        [name]="name()"
        [type]="revealed() ? 'text' : type()"
        [formControl]="control()"
        [attr.autocomplete]="autocomplete()"
        [attr.autocapitalize]="type() === 'text' ? null : 'none'"
        [attr.spellcheck]="type() === 'text' ? null : 'false'"
        required
        [class.is-invalid]="error()"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [class.has-reveal]="type() === 'password'"
      />
      @if (type() === 'password') {
        <button
          type="button"
          class="icon-btn reveal"
          [attr.aria-label]="'auth.showPassword' | translate"
          [attr.aria-pressed]="revealed()"
          [attr.aria-controls]="name()"
          (click)="revealed.set(!revealed())"
        >
          <i
            class="bi"
            [class.bi-eye]="!revealed()"
            [class.bi-eye-slash]="revealed()"
            aria-hidden="true"
          ></i>
        </button>
      }
    </div>
    @if (hint(); as text) {
      <div class="form-text" [id]="name() + '-hint'">{{ text | translate }}</div>
    }
    @if (error(); as problem) {
      <div class="invalid-feedback d-block" [id]="name() + '-error'">
        {{ 'auth.field.' + problem.code | translate: problem.params }}
      </div>
    }
  `,
  // The `type` input would otherwise stay on this element as an attribute, where Bootstrap's
  // right-to-left rule for [type=email] turns the label and the error left to right.
  host: { class: 'd-block mb-3', '[attr.type]': 'null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormField implements OnInit {
  readonly control = input.required<FormControl<string>>();
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly autocomplete = input<string | null>(null);
  readonly hint = input<string | null>(null);

  protected readonly revealed = signal(false);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // Errors can arrive from the server, after the view was last checked.
    this.control()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.changes.markForCheck());
  }

  protected error(): { code: string; params?: Record<string, number> } | null {
    const { errors, touched } = this.control();
    if (!errors || !touched) {
      return null;
    }
    if (errors['server']) {
      return errors['server'] as { code: string; params?: Record<string, number> };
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

  protected describedBy(): string | null {
    const ids = [
      this.hint() ? `${this.name()}-hint` : null,
      this.error() ? `${this.name()}-error` : null,
    ].filter(Boolean);
    return ids.length ? ids.join(' ') : null;
  }
}
