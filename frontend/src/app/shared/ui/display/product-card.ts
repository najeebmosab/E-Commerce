import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Price } from './price';
import { Backdrop, ProductStage } from './product-stage';
import { StockIndicator } from './stock-indicator';

/**
 * A product in a grid. With a link, the whole card opens it. An extra control (for example "add")
 * is projected with the `cardAction` attribute and stays separately clickable.
 */
@Component({
  selector: 'app-product-card',
  imports: [RouterLink, TranslatePipe, ProductStage, Price, StockIndicator],
  template: `
    <div class="shot">
      <app-product-stage
        [backdrop]="backdrop()"
        [image]="image()"
        [width]="imageWidth()"
        [height]="imageHeight()"
        sizes="(min-width: 40em) 12rem, 40vw"
        [eager]="eager()"
      />
      <ng-content select="[cardAction]" />
    </div>
    <h3>
      @if (link(); as target) {
        <a [routerLink]="target" [queryParams]="queryParams()">
          <bdi>{{ name() }}</bdi>
        </a>
      } @else {
        <bdi>{{ name() }}</bdi>
      }
    </h3>
    @if (brand(); as maker) {
      <p class="brand">
        <bdi>{{ maker }}</bdi>
      </p>
    }
    <div class="facts">
      <strong>
        @if (from()) {
          <small>{{ 'common.ui.priceFrom' | translate }}</small>
        }
        <app-price [amount]="price()" />
      </strong>
      @if (quantity(); as left) {
        <app-stock-indicator [quantity]="left" />
      } @else if (quantity() === 0) {
        <app-stock-indicator [quantity]="0" />
      }
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow-wrap: break-word;
    }
    .shot {
      position: relative;
    }
    app-product-stage {
      aspect-ratio: 4 / 5;
    }
    .shot ::ng-deep [cardAction] {
      position: absolute;
      z-index: 2;
      inset-inline-end: var(--space-2);
      bottom: var(--space-2);
    }
    h3 {
      margin: 0.625rem 0 0;
      font-family: var(--f-body);
      font-size: var(--fs-base);
      font-weight: var(--fw-semibold);
      letter-spacing: 0;
      line-height: var(--lh-snug);
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    :host:has(a:focus-visible) app-product-stage {
      outline: 3px solid var(--focus);
      outline-offset: 2px;
    }
    a:focus-visible {
      outline: 0;
    }
    .brand {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-s);
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 0 var(--space-3);
      margin-block-start: var(--space-1);
    }
    strong {
      font-family: var(--f-display);
      font-size: 1.1875rem;
    }
    small {
      margin-inline-end: 0.3em;
      color: var(--muted);
      font-family: var(--f-body);
      font-size: var(--fs-s);
      font-weight: var(--fw-regular);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly name = input.required<string>();
  readonly price = input.required<number>();
  /** How many are left, or null when only "there are some" is known, which is not said. */
  readonly quantity = input.required<number | null>();
  /** The price is the lowest of several. */
  readonly from = input(false);
  readonly eager = input(false);
  readonly brand = input<string | null>(null);
  readonly image = input<string | null>(null);
  readonly imageWidth = input<number | null>(null);
  readonly imageHeight = input<number | null>(null);
  readonly backdrop = input<Backdrop>('stone');
  readonly link = input<string | null>(null);
  readonly queryParams = input<Record<string, string> | null>(null);
}
