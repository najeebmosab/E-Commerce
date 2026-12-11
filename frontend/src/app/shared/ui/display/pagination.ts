import { ChangeDetectionStrategy, Component, computed, effect, input, model } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** "1–8 of 13", with Previous and Next. Hidden when there is nothing to page through. */
@Component({
  selector: 'app-pagination',
  imports: [TranslatePipe],
  template: `
    @if (total() > 0) {
      <nav [attr.aria-label]="'common.ui.page.label' | translate">
        <p aria-live="polite">
          {{ 'common.ui.page.range' | translate: range() }}
        </p>
        <div>
          <button
            type="button"
            class="btn btn-outline-secondary"
            data-page="previous"
            [disabled]="page() <= 1"
            (click)="page.set(page() - 1)"
          >
            {{ 'common.ui.page.previous' | translate }}
          </button>
          <button
            type="button"
            class="btn btn-outline-secondary"
            data-page="next"
            [disabled]="page() >= pages()"
            (click)="page.set(page() + 1)"
          >
            {{ 'common.ui.page.next' | translate }}
          </button>
        </div>
      </nav>
    }
  `,
  styles: `
    nav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
    }
    p {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-m);
    }
    div {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pagination {
  readonly total = input.required<number>();
  readonly pageSize = input(20);
  /** The first page is 1. */
  readonly page = model(1);

  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly range = computed(() => ({
    from: (this.page() - 1) * this.pageSize() + 1,
    to: Math.min(this.page() * this.pageSize(), this.total()),
    total: this.total(),
  }));

  constructor() {
    // Fewer results than before (a filter, a deletion) can leave the page past the end. A total of
    // zero is left alone: it is also what a list reports while it is loading.
    effect(() => {
      if (this.total() > 0 && this.page() > this.pages()) {
        this.page.set(this.pages());
      }
    });
  }
}
