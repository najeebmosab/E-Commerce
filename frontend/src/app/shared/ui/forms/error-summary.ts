import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  inject,
  input,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FieldProblem, problemOf, redrawOnChange } from './field-state';

export interface SummaryField {
  /** The control's name in the form, which is also the id of its element. */
  name: string;
  /** Translation key of the field's label. */
  label: string;
  /** The element to focus, when it is not the one with the control's name. */
  target?: string;
}

/**
 * For long forms: lists every field that needs attention, each a link to it. After a refused submit,
 * mark the controls as touched and call `focus()`.
 */
@Component({
  selector: 'app-error-summary',
  imports: [TranslatePipe],
  template: `
    @if (entries().length) {
      <div class="box">
        <h2 [id]="headingId">{{ 'common.field.summary' | translate }}</h2>
        <ul>
          @for (entry of entries(); track entry.field.name) {
            <li>
              <a
                [href]="'#' + (entry.field.target ?? entry.field.name)"
                (click)="go($event, entry.field)"
              >
                {{ entry.field.label | translate }}:
                {{ 'common.field.' + entry.problem.code | translate: entry.problem.params }}
              </a>
            </li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    .box {
      margin-block-end: var(--space-4);
      padding: 0.875rem var(--space-4);
      border-radius: var(--r-m);
      background: var(--danger-soft);
      box-shadow: inset 0 0 0 1.5px var(--danger);
    }
    h2 {
      margin: 0;
      color: var(--danger);
      font-family: var(--f-body);
      font-size: var(--fs-base);
      letter-spacing: 0;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--target);
      color: var(--ink);
      text-decoration: underline;
      overflow-wrap: anywhere;
    }
  `,
  host: {
    class: 'd-block',
    tabindex: '-1',
    role: 'group',
    '[attr.aria-labelledby]': 'entries().length ? headingId : null',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorSummary implements OnInit {
  readonly form = input.required<FormGroup>();
  readonly fields = input.required<readonly SummaryField[]>();

  private static count = 0;
  protected readonly headingId = `error-summary-${++ErrorSummary.count}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly watch = redrawOnChange();

  ngOnInit(): void {
    this.watch(this.form());
  }

  protected entries(): { field: SummaryField; problem: FieldProblem }[] {
    return this.fields().flatMap((field) => {
      const control = this.form().get(field.name);
      const problem = control ? problemOf(control) : null;
      return problem ? [{ field, problem }] : [];
    });
  }

  /** Moves the keyboard here, once the list has been drawn. */
  focus(): void {
    setTimeout(() => this.host.nativeElement.focus());
  }

  protected go(event: Event, field: SummaryField): void {
    // With <base href="/"> the link would leave the page, so focus is moved here instead.
    event.preventDefault();
    this.host.nativeElement.ownerDocument.getElementById(field.target ?? field.name)?.focus();
  }
}
