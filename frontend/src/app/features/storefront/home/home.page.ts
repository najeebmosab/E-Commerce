import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ProductStage } from '../../../shared/ui/display/product-stage';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { backdropOf } from '../backdrops';
import { ProductGrid } from '../product-grid';

/** PG-S01: search, the categories and the newest products. */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink, TranslatePipe, SearchBox, ProductStage, ProductGrid, ResourceState],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly api = inject(CatalogApi);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);

  // The names come from the server in the chosen language, so a change asks again.
  private readonly code = computed(() => this.language.current().code);
  protected readonly categories = rxResource({
    params: () => this.code(),
    stream: () => this.api.categories(),
  });
  protected readonly newest = rxResource({
    params: () => this.code(),
    stream: () => this.api.products({ sort: 'newest', pageSize: 8 }),
  });
  protected readonly shown = computed(() =>
    this.categories.hasValue() ? this.categories.value().filter((c) => c.productCount > 0) : [],
  );
  protected readonly backdrop = backdropOf;

  protected search(q: string): void {
    void this.router.navigate(['/products'], { queryParams: q ? { q } : {} });
  }
}
