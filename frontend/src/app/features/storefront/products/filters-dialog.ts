import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { Brand, Category } from '../../../core/catalog/catalog.models';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { Filters, NO_FILTERS, ProductFilters } from './product-filters';

export const FILTERS_TITLE_ID = 'filters-dialog-title';

/** The filters as a sheet on a phone. Closes with what was chosen. */
@Component({
  selector: 'app-filters-dialog',
  imports: [SheetFrame, ProductFilters],
  template: `
    <app-sheet-frame
      title="storefront.filters.title"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      <app-product-filters
        [value]="value()"
        [categories]="categories()"
        [brands]="brands()"
        [q]="q()"
        (applied)="modal.close($event)"
      />
    </app-sheet-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltersDialog {
  protected readonly modal = inject(NgbActiveModal);
  protected readonly titleId = FILTERS_TITLE_ID;
  protected readonly value = signal<Filters>(NO_FILTERS);
  protected readonly categories = signal<readonly Category[]>([]);
  protected readonly brands = signal<readonly Brand[]>([]);
  protected readonly q = signal('');

  /** Called by the page that opens the dialog, before it is drawn. */
  start(
    value: Filters,
    categories: readonly Category[],
    brands: readonly Brand[],
    q: string,
  ): void {
    this.value.set(value);
    this.categories.set(categories);
    this.brands.set(brands);
    this.q.set(q);
  }
}
