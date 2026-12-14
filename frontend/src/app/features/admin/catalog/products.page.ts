import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { smallPicture } from '../../../core/catalog/media';
import { LanguageService } from '../../../core/i18n/language.service';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { FilterChips } from '../../../shared/ui/display/filter-chips';
import { Pagination } from '../../../shared/ui/display/pagination';
import { Price } from '../../../shared/ui/display/price';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { StatusChip, ChipTone } from '../../../shared/ui/display/status-chip';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminProductSummary, ProductStatus } from './admin-catalog.models';
import { BRANDS_TITLE_ID, BrandsDialog } from './brands-dialog';

const PAGE_SIZE = 20;
const TONES: Record<ProductStatus, ChipTone> = {
  Draft: 'warn',
  Published: 'ok',
  Archived: 'neutral',
};

/** PG-A02: the products. */
@Component({
  selector: 'app-admin-products-page',
  imports: [
    RouterLink,
    TranslatePipe,
    SearchBox,
    FilterChips,
    DataList,
    DataCell,
    Price,
    StatusChip,
    Pagination,
  ],
  templateUrl: './products.page.html',
  styleUrl: './products.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsPage {
  private readonly api = inject(AdminCatalogApi);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly small = smallPicture;
  protected readonly tones = TONES;
  protected readonly typed = signal('');
  private readonly q = signal('');
  protected readonly status = signal('');
  protected readonly page = signal(1);

  protected readonly products = rxResource({
    params: () => ({
      language: this.language.current().code,
      q: this.q(),
      status: this.status() as ProductStatus | '',
      page: this.page(),
    }),
    stream: ({ params }) =>
      this.api.products({
        q: params.q,
        status: params.status,
        page: params.page,
        pageSize: PAGE_SIZE,
      }),
  });
  protected readonly rows = computed(() =>
    this.products.hasValue() ? this.products.value().items : [],
  );
  protected readonly total = computed(() =>
    this.products.hasValue() ? this.products.value().totalItems : 0,
  );
  protected readonly choices = computed(() => {
    const counts = this.products.hasValue() ? this.products.value().statusCounts : null;
    return [
      { value: '', label: 'admin.products.anyStatus', count: counts?.all },
      { value: 'Draft', label: 'admin.status.Draft', count: counts?.draft },
      { value: 'Published', label: 'admin.status.Published', count: counts?.published },
      { value: 'Archived', label: 'admin.status.Archived', count: counts?.archived },
    ];
  });

  protected readonly columns: readonly DataColumn[] = [
    { key: 'image', label: 'admin.products.picture', area: 'media' },
    { key: 'name', label: 'admin.products.name', area: 'title' },
    { key: 'price', label: 'admin.products.price', area: 'value' },
    { key: 'status', label: 'admin.editor.status', area: 'chip' },
    { key: 'category', label: 'admin.editor.category', area: 'meta' },
    { key: 'stock', label: 'admin.products.stock', area: 'meta' },
    { key: 'actions', label: 'admin.products.actions', area: 'actions' },
  ];
  protected readonly id = (row: AdminProductSummary) => row.id;
  protected readonly asStatus = (status: string) => status as ProductStatus;

  protected search(q: string): void {
    this.q.set(q);
    this.page.set(1);
  }

  protected choose(status: string): void {
    this.status.set(status);
    this.page.set(1);
  }

  protected brands(): void {
    const dialog = this.dialogs.open(BrandsDialog, { titleId: BRANDS_TITLE_ID });
    // A brand may have been renamed, which the rows show.
    void dialog.result.then(
      () => this.products.reload(),
      () => this.products.reload(),
    );
  }
}
