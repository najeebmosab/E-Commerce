import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DataCell, DataColumn, DataList } from '../../shared/ui/display/data-list';
import { FilterChips, FilterChoice } from '../../shared/ui/display/filter-chips';
import { FilterTag } from '../../shared/ui/display/filter-tag';
import { Pagination } from '../../shared/ui/display/pagination';
import { Price } from '../../shared/ui/display/price';
import { ProductCard } from '../../shared/ui/display/product-card';
import { ProductStage } from '../../shared/ui/display/product-stage';
import { SearchBox } from '../../shared/ui/display/search-box';
import { ChipTone, StatusChip } from '../../shared/ui/display/status-chip';
import { StockIndicator } from '../../shared/ui/display/stock-indicator';
import { TabLink, Tabs } from '../../shared/ui/display/tabs';
import { ORDERS, PRODUCTS, SampleOrder } from './fixtures';

@Component({
  selector: 'app-gallery-display',
  imports: [
    TranslatePipe,
    DataCell,
    DataList,
    FilterChips,
    FilterTag,
    Pagination,
    Price,
    ProductCard,
    ProductStage,
    SearchBox,
    StatusChip,
    StockIndicator,
    Tabs,
  ],
  template: `
    <section aria-labelledby="g-products">
      <h2 id="g-products">{{ 'gallery.section.products' | translate }}</h2>
      <div class="grid">
        @for (product of products; track product.id) {
          <app-product-card
            brand="Tessel"
            [name]="'gallery.product.' + product.id | translate"
            [price]="product.price"
            [quantity]="product.quantity"
            [image]="'gallery/img/' + product.id + '.png'"
            [backdrop]="product.backdrop"
          >
            @if (product.quantity) {
              <button cardAction type="button" class="btn btn-primary btn-sm">
                {{ 'gallery.product.add' | translate }}
              </button>
            }
          </app-product-card>
        }
      </div>
      <div class="row mt-3">
        @for (tone of tones; track tone) {
          <app-status-chip [tone]="tone" [label]="'gallery.chip.' + tone" />
        }
        <app-stock-indicator [quantity]="24" />
        <app-stock-indicator [quantity]="3" />
        <app-stock-indicator [quantity]="0" />
        <app-price [amount]="1234567.5" />
        <app-product-stage
          class="sample-stage"
          backdrop="blue"
          image="gallery/img/lamp.png"
          [alt]="'gallery.product.picture' | translate"
        />
      </div>
    </section>

    <section aria-labelledby="g-lists">
      <h2 id="g-lists">{{ 'gallery.section.lists' | translate }}</h2>
      <app-search-box label="gallery.list.search" [(value)]="search" />
      <app-filter-chips
        class="my-3"
        label="gallery.list.filter"
        [choices]="filters"
        [(selected)]="filter"
      />
      @if (tagged()) {
        <app-filter-tag [label]="'gallery.list.tag' | translate" (removed)="tagged.set(false)" />
      }
      <app-data-list
        class="d-block my-3"
        label="gallery.list.label"
        [columns]="columns"
        [rows]="rows()"
        [trackBy]="byId"
      >
        <ng-template appDataCell="order" let-row>
          <bdi dir="ltr">{{ row.id }}</bdi>
        </ng-template>
        <ng-template appDataCell="customer" let-row>
          <bdi>{{ row.customer }}</bdi>
        </ng-template>
        <ng-template appDataCell="total" let-row>
          <app-price [amount]="row.total" />
        </ng-template>
        <ng-template appDataCell="status" let-row>
          <app-status-chip [tone]="row.tone" [label]="'gallery.chip.' + row.tone" />
        </ng-template>
        <ng-template appDataCell="actions" let-row>
          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="('gallery.list.open' | translate) + ' ' + row.id"
          >
            <i class="bi bi-chevron-right flip-rtl" aria-hidden="true"></i>
          </button>
        </ng-template>
      </app-data-list>
      <app-pagination [total]="195" [(page)]="page" />
      <h3>{{ 'gallery.list.tabsLabel' | translate }}</h3>
      <app-tabs label="gallery.list.tabsLabel" [tabs]="views" />
      <app-tabs
        class="d-block mt-3"
        variant="segmented"
        label="gallery.list.segmented"
        [tabs]="periods"
      />
    </section>
  `,
  styleUrl: './gallery.scss',
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 9rem), 1fr));
      gap: var(--space-5) var(--space-3);
    }
    @media (min-width: 40em) {
      .grid {
        grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
      }
    }
    .sample-stage {
      width: 8rem;
      height: 8rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryDisplay {
  protected readonly products = PRODUCTS;
  protected readonly tones: readonly ChipTone[] = ['neutral', 'brand', 'ok', 'warn', 'danger'];
  protected readonly search = signal('');
  protected readonly filter = signal('all');
  protected readonly tagged = signal(true);
  protected readonly page = signal(1);

  protected readonly filters: readonly FilterChoice[] = [
    { value: 'all', label: 'gallery.list.all', count: ORDERS.length },
    ...ORDERS.map((o) => ({ value: o.tone, label: `gallery.chip.${o.tone}`, count: 1 })),
  ];
  protected readonly columns: readonly DataColumn[] = [
    { key: 'order', label: 'gallery.list.order', area: 'title' },
    { key: 'customer', label: 'gallery.list.customer', area: 'meta' },
    { key: 'total', label: 'gallery.list.total', area: 'value' },
    { key: 'status', label: 'gallery.list.status', area: 'chip' },
    { key: 'actions', label: 'gallery.list.actions', area: 'actions' },
  ];
  protected readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    return ORDERS.filter(
      (o) =>
        (this.filter() === 'all' || o.tone === this.filter()) &&
        `${o.id} ${o.customer}`.toLowerCase().includes(term),
    );
  });
  protected readonly byId = (order: SampleOrder) => order.id;

  protected readonly views: readonly TabLink[] = [
    { label: 'gallery.list.tabDetails', link: '/dev/gallery' },
    { label: 'gallery.list.tabHistory', link: '/dev/gallery', queryParams: { view: 'history' } },
  ];
  protected readonly periods: readonly TabLink[] = [
    { label: 'gallery.list.week', link: '/dev/gallery' },
    { label: 'gallery.list.month', link: '/dev/gallery', queryParams: { view: 'month' } },
  ];
}
