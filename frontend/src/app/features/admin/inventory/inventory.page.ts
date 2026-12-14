import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { smallPicture } from '../../../core/catalog/media';
import { LanguageService } from '../../../core/i18n/language.service';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { FilterChips } from '../../../shared/ui/display/filter-chips';
import { Pagination } from '../../../shared/ui/display/pagination';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { StockIndicator } from '../../../shared/ui/display/stock-indicator';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { ADJUST_TITLE_ID, AdjustStockDialog } from './adjust-stock-dialog';
import { InventoryApi } from './inventory.api';
import { InventoryRow, StockFilter } from './inventory.models';
import { HISTORY_TITLE_ID, StockHistoryDialog } from './stock-history-dialog';

const PAGE_SIZE = 20;

/** PG-A04: the stock of every variant. */
@Component({
  selector: 'app-admin-inventory-page',
  imports: [TranslatePipe, SearchBox, FilterChips, DataList, DataCell, StockIndicator, Pagination],
  templateUrl: './inventory.page.html',
  styleUrl: './inventory.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InventoryPageView {
  private readonly api = inject(InventoryApi);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly small = smallPicture;
  protected readonly typed = signal('');
  private readonly q = signal('');
  protected readonly filter = signal<string>('all');
  protected readonly page = signal(1);

  protected readonly inventory = rxResource({
    params: () => ({
      language: this.language.current().code,
      q: this.q(),
      filter: this.filter() as StockFilter,
      page: this.page(),
    }),
    stream: ({ params }) =>
      this.api.list({
        q: params.q,
        filter: params.filter,
        page: params.page,
        pageSize: PAGE_SIZE,
      }),
  });
  private readonly value = computed(() =>
    this.inventory.hasValue() ? this.inventory.value() : null,
  );
  protected readonly rows = computed(() => this.value()?.items ?? []);
  protected readonly total = computed(() => this.value()?.totalItems ?? 0);
  protected readonly threshold = computed(() => this.value()?.lowStockThreshold ?? 0);
  protected readonly choices = computed(() => {
    const counts = this.value()?.counts;
    return [
      { value: 'all', label: 'admin.inventory.all', count: counts?.all },
      { value: 'low', label: 'admin.inventory.low', count: counts?.low },
      { value: 'out', label: 'admin.inventory.out', count: counts?.out },
    ];
  });
  protected readonly emptyHeading = computed(() => {
    if (this.q()) {
      return 'admin.noMatch';
    }
    if (this.filter() === 'low') {
      return 'admin.inventory.nothingLow';
    }
    return this.filter() === 'out' ? 'admin.inventory.nothingOut' : 'admin.inventory.empty';
  });

  protected readonly columns: readonly DataColumn[] = [
    { key: 'image', label: 'admin.products.picture', area: 'media' },
    { key: 'name', label: 'admin.products.name', area: 'title' },
    { key: 'quantity', label: 'admin.inventory.available', area: 'value' },
    { key: 'status', label: 'admin.editor.status', area: 'chip' },
    { key: 'sku', label: 'admin.variants.sku', area: 'meta' },
    { key: 'actions', label: 'admin.products.actions', area: 'toolbar' },
  ];
  protected readonly id = (row: InventoryRow) => row.variantId;

  /** The variant last adjusted, until the list has been read again. */
  private readonly adjusted = signal<number | null>(null);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    // An adjusted variant may leave the filtered list, and the button that had the focus with it.
    effect(() => {
      const id = this.adjusted();
      if (id === null || this.inventory.isLoading()) {
        return;
      }
      this.adjusted.set(null);
      if (!this.rows().some((row) => row.variantId === id)) {
        this.heading().nativeElement.focus();
      }
    });
  }

  protected search(q: string): void {
    this.q.set(q);
    this.page.set(1);
  }

  protected choose(filter: string): void {
    this.filter.set(filter);
    this.page.set(1);
  }

  protected adjust(row: InventoryRow): void {
    const dialog = this.dialogs.open(AdjustStockDialog, { titleId: ADJUST_TITLE_ID });
    (dialog.componentInstance as AdjustStockDialog).start(row);
    // Read again however it ends: a request whose answer was lost may still have been saved.
    const again = () => {
      this.adjusted.set(row.variantId);
      this.inventory.reload();
    };
    void dialog.result.then(again, again);
  }

  protected history(row: InventoryRow): void {
    const dialog = this.dialogs.open(StockHistoryDialog, {
      titleId: HISTORY_TITLE_ID,
      wide: true,
    });
    (dialog.componentInstance as StockHistoryDialog).start(row);
  }

  protected name(row: InventoryRow): string {
    return row.options ? `${row.productName}, ${row.options}` : row.productName;
  }
}
