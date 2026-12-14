import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ProductSummary } from '../../core/catalog/catalog.models';
import { ProductCard } from '../../shared/ui/display/product-card';
import { backdropOf } from './backdrops';

/** Products in two columns on a phone and more on wider screens. */
@Component({
  selector: 'app-product-grid',
  imports: [ProductCard],
  template: `
    <ul>
      @for (product of products(); track product.id; let index = $index) {
        <li>
          <app-product-card
            [name]="product.name"
            [eager]="index < firstRow"
            [brand]="product.brandName"
            [price]="product.priceFrom"
            [from]="product.hasPriceRange"
            [quantity]="product.inStock ? null : 0"
            [image]="product.image?.url ?? null"
            [imageWidth]="product.image?.width ?? null"
            [imageHeight]="product.image?.height ?? null"
            [backdrop]="backdrop(product.id)"
            [link]="'/products/' + product.slug"
          />
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      /* Two at most; one when enlarged text would no longer fit two, so that a price never sticks out. */
      grid-template-columns: repeat(auto-fill, minmax(min(100%, max(8.5rem, 40%)), 1fr));
      gap: var(--space-6) 0.75rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
    }
    @media (min-width: 40em) {
      ul {
        grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
        column-gap: var(--space-4);
      }
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductGrid {
  readonly products = input.required<readonly ProductSummary[]>();
  protected readonly backdrop = backdropOf;
  // The most columns the grid has on a desktop: the pictures a visitor sees at once.
  protected readonly firstRow = 6;
}
