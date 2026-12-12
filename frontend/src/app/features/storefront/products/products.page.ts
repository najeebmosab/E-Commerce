import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { Category } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { Pagination } from '../../../shared/ui/display/pagination';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { ProductGrid } from '../product-grid';

const PAGE_SIZE = 24;

/** PG-S02. What is shown is in the address, so it can be shared and the back button works. */
@Component({
  selector: 'app-products-page',
  imports: [RouterLink, TranslatePipe, SearchBox, ProductGrid, ResourceState, Pagination],
  templateUrl: './products.page.html',
  styleUrl: './products.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsPage {
  private readonly api = inject(CatalogApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly language = inject(LanguageService);

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly code = computed(() => this.language.current().code);

  protected readonly q = computed(() => this.params().get('q') ?? '');
  protected readonly category = computed(() => this.params().get('category') ?? '');
  protected readonly page = computed(() =>
    Math.max(1, Math.floor(Number(this.params().get('page'))) || 1),
  );
  protected readonly typed = linkedSignal(() => this.q());
  protected readonly pageSize = PAGE_SIZE;

  protected readonly categories = rxResource({
    params: () => this.code(),
    stream: () => this.api.categories(),
  });
  protected readonly products = rxResource({
    params: () => ({
      language: this.code(),
      q: this.q(),
      category: this.category(),
      page: this.page(),
    }),
    stream: ({ params }) =>
      this.api.products({
        q: params.q,
        category: params.category,
        page: params.page,
        pageSize: PAGE_SIZE,
      }),
  });

  protected readonly total = computed(() =>
    this.products.hasValue() ? this.products.value().totalItems : 0,
  );
  protected readonly categoryName = computed(() => {
    if (!this.categories.hasValue()) {
      return null;
    }
    const all: Category[] = this.categories.value().flatMap((c) => [c, ...c.children]);
    return all.find((c) => c.slug === this.category())?.name ?? null;
  });

  protected search(q: string): void {
    this.go({ q: q || null, page: null });
  }

  protected turn(page: number): void {
    this.go({ page: page > 1 ? page : null });
  }

  private go(queryParams: Params): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}
