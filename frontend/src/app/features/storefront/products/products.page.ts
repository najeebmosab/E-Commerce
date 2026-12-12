import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { Category, ProductSort } from '../../../core/catalog/catalog.models';
import { FormatService } from '../../../core/i18n/format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { DESKTOP, mediaQuery } from '../../../core/media-query';
import { FilterTag } from '../../../shared/ui/display/filter-tag';
import { Pagination } from '../../../shared/ui/display/pagination';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { ProductGrid } from '../product-grid';
import { FILTERS_TITLE_ID, FiltersDialog } from './filters-dialog';
import { Filters, ProductFilters, priceOf, toQuery } from './product-filters';

const PAGE_SIZE = 24;
const SORTS: readonly ProductSort[] = ['newest', 'price_asc', 'price_desc', 'name'];

interface Tag {
  id: string;
  label: string;
  without: Partial<Filters>;
}

/** PG-S02. What is shown is in the address, so it can be shared and the back button works. */
@Component({
  selector: 'app-products-page',
  imports: [
    RouterLink,
    TranslatePipe,
    SearchBox,
    ProductGrid,
    ResourceState,
    Pagination,
    ProductFilters,
    FilterTag,
  ],
  templateUrl: './products.page.html',
  styleUrl: './products.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsPage {
  private readonly api = inject(CatalogApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly language = inject(LanguageService);
  private readonly format = inject(FormatService);
  private readonly dialogs = inject(DialogService);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly code = computed(() => this.language.current().code);

  protected readonly wide = mediaQuery(DESKTOP);
  protected readonly sorts = SORTS;
  protected readonly pageSize = PAGE_SIZE;

  protected readonly q = computed(() => this.params().get('q') ?? '');
  protected readonly typed = linkedSignal(() => this.q());
  protected readonly page = computed(() =>
    Math.max(1, Math.floor(Number(this.params().get('page'))) || 1),
  );
  protected readonly sort = computed(
    () => SORTS.find((sort) => sort === this.params().get('sort')) ?? 'newest',
  );
  protected readonly filters = computed<Filters>(() => {
    const params = this.params();
    return {
      category: params.get('category') ?? '',
      brandIds: params
        .getAll('brandId')
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0),
      minPrice: params.get('minPrice') ?? '',
      maxPrice: params.get('maxPrice') ?? '',
      inStock: params.get('inStock') === 'true',
    };
  });

  protected readonly categories = rxResource({
    params: () => this.code(),
    stream: () => this.api.categories(),
  });
  protected readonly brands = rxResource({ stream: () => this.api.brands() });
  private readonly query = computed(() => ({
    ...toQuery(this.filters()),
    q: this.q(),
    sort: this.sort(),
    page: this.page(),
    pageSize: PAGE_SIZE,
  }));
  protected readonly products = rxResource({
    // The names come from the server in the chosen language, so a change of language asks again.
    params: () => ({ language: this.code(), query: this.query() }),
    stream: ({ params }) => this.api.products(params.query),
  });

  protected readonly total = computed(() =>
    this.products.hasValue() ? this.products.value().totalItems : 0,
  );
  private readonly allCategories = computed<Category[]>(() =>
    this.categories.hasValue() ? this.categories.value().flatMap((c) => [c, ...c.children]) : [],
  );
  protected readonly categoryName = computed(
    () => this.allCategories().find((c) => c.slug === this.filters().category)?.name ?? null,
  );

  /** What narrows the list, each removable by itself. */
  protected readonly tags = computed<Tag[]>(() => {
    const filters = this.filters();
    const tags: Tag[] = [];
    const category = this.categoryName();
    if (category) {
      tags.push({ id: 'category', label: category, without: { category: '' } });
    }
    for (const brand of this.brands.hasValue() ? this.brands.value() : []) {
      if (filters.brandIds.includes(brand.id)) {
        tags.push({
          id: `brand-${brand.id}`,
          label: brand.name,
          without: { brandIds: filters.brandIds.filter((id) => id !== brand.id) },
        });
      }
    }
    const [min, max] = [priceOf(filters.minPrice), priceOf(filters.maxPrice)];
    if (min !== undefined || max !== undefined) {
      const money = (amount: number) => this.format.money(amount);
      const range =
        min === undefined
          ? `≤ ${money(max!)}`
          : max === undefined
            ? `≥ ${money(min)}`
            : `${money(min)} – ${money(max)}`;
      // Isolated as left-to-right, so that the sign stays beside its amount in Arabic and Hebrew.
      tags.push({
        id: 'price',
        label: `⁦${range}⁩`,
        without: { minPrice: '', maxPrice: '' },
      });
    }
    if (filters.inStock) {
      tags.push({ id: 'stock', label: 'storefront.filters.inStock', without: { inStock: false } });
    }
    return tags;
  });

  protected search(q: string): void {
    this.go({ q: q || null, page: null });
  }

  protected turn(page: number): void {
    this.go({ page: page > 1 ? page : null });
  }

  protected order(sort: string): void {
    this.go({ sort: sort === 'newest' ? null : sort, page: null });
  }

  protected remove(tag: Tag): void {
    this.apply({ ...this.filters(), ...tag.without });
  }

  protected apply(filters: Filters): void {
    this.go({
      category: filters.category || null,
      brandId: filters.brandIds.length ? filters.brandIds : null,
      minPrice: filters.minPrice || null,
      maxPrice: filters.maxPrice || null,
      inStock: filters.inStock || null,
      page: null,
    });
  }

  protected openFilters(): void {
    const dialog = this.dialogs.open(FiltersDialog, { titleId: FILTERS_TITLE_ID });
    (dialog.componentInstance as FiltersDialog).start(
      this.filters(),
      this.categories.hasValue() ? this.categories.value() : [],
      this.brands.hasValue() ? this.brands.value() : [],
      this.q(),
    );
    void dialog.result.then(
      (filters: Filters) => this.apply(filters),
      () => undefined,
    );
  }

  private go(queryParams: Params): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}
