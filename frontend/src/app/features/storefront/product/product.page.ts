import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '../../../core/api/api-error';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { ProductDetail } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { Price } from '../../../shared/ui/display/price';
import { StockIndicator } from '../../../shared/ui/display/stock-indicator';
import { EmptyState } from '../../../shared/ui/feedback/empty-state';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { backdropOf } from '../backdrops';
import { AddToCart } from './add-to-cart';
import { ProductPictures } from './product-pictures';
import { OptionPicker, ProductOption } from './option-picker';

type Variant = ProductDetail['variants'][number];

/** PG-S03: one product, with the price and availability of the chosen variant. */
@Component({
  selector: 'app-product-page',
  imports: [
    RouterLink,
    TranslatePipe,
    ProductPictures,
    OptionPicker,
    Price,
    StockIndicator,
    EmptyState,
    ResourceState,
    AddToCart,
  ],
  templateUrl: './product.page.html',
  styleUrl: './product.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPage {
  private readonly api = inject(CatalogApi);
  private readonly language = inject(LanguageService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly store = rxResource({ stream: () => this.api.store() });

  protected readonly product = rxResource({
    params: () => ({
      slug: this.params().get('slug') ?? '',
      language: this.language.current().code,
    }),
    stream: ({ params }) => this.api.product(params.slug),
  });
  protected readonly unavailable = computed(() => {
    const error = this.product.error();
    return error instanceof ApiError && error.code === 'not_found';
  });
  protected readonly shown = computed(() =>
    this.product.hasValue() ? this.product.value() : null,
  );
  protected readonly taxRate = computed(() =>
    this.store.hasValue() ? this.store.value().taxRate : null,
  );

  /** The first variant that can be bought, until the visitor chooses. It survives a reload. */
  protected readonly variant = linkedSignal<ProductDetail | null, Variant | null>({
    source: () => this.shown(),
    computation: (product, previous) => {
      if (!product) {
        return previous?.value ?? null;
      }
      return (
        product.variants.find((v) => v.id === previous?.value?.id) ??
        product.variants.find((v) => v.availableQuantity > 0) ??
        product.variants[0] ??
        null
      );
    },
  });

  protected readonly images = computed(() => {
    const all = this.shown()?.images ?? [];
    const chosen = this.variant()?.optionValueIds ?? [];
    const matching = all.filter(
      (image) => image.optionValueId === null || chosen.includes(image.optionValueId),
    );
    return matching.length ? matching : all;
  });
  protected readonly backdrop = computed(() => backdropOf(this.shown()?.id ?? 0));

  protected selected(option: ProductOption): number | undefined {
    const chosen = this.variant()?.optionValueIds ?? [];
    return option.values.find((value) => chosen.includes(value.id))?.id;
  }

  /**
   * The variant with the chosen value that keeps most of the other choices. Not every combination is
   * sold, so another choice may move with it.
   */
  protected pick(valueId: number): void {
    const current = this.variant()?.optionValueIds ?? [];
    const score = (variant: Variant) =>
      variant.optionValueIds.filter((id) => current.includes(id)).length * 2 +
      (variant.availableQuantity > 0 ? 1 : 0);
    const [best] = (this.shown()?.variants ?? [])
      .filter((variant) => variant.optionValueIds.includes(valueId))
      .sort((a, b) => score(b) - score(a));
    if (best) {
      this.variant.set(best);
    }
  }
}
