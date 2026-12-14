import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ProductImage } from '../../../core/catalog/catalog.models';
import { pictureSet } from '../../../core/catalog/media';
import { Backdrop, ProductStage } from '../../../shared/ui/display/product-stage';

/** The pictures of a product: swiped through on a phone, with a button for each. */
@Component({
  selector: 'app-product-pictures',
  imports: [TranslatePipe, ProductStage],
  template: `
    <div class="frame">
      <ul
        #strip
        (scroll)="follow()"
        tabindex="0"
        [attr.aria-label]="'storefront.product.pictures' | translate"
      >
        @for (image of images(); track image.id; let first = $first) {
          <li>
            <app-product-stage [backdrop]="backdrop()">
              <img
                sizes="(min-width: 80em) 44rem, (min-width: 64em) 52vw, 85vw"
                [attr.srcset]="pictureSet(image.url, image.width)"
                [src]="image.url"
                [alt]="image.alt"
                [width]="image.width"
                [height]="image.height"
                [attr.loading]="first ? 'eager' : 'lazy'"
                [attr.fetchpriority]="first ? 'high' : null"
                draggable="false"
              />
            </app-product-stage>
          </li>
        }
      </ul>
      @if (images().length > 1) {
        <p class="count" aria-hidden="true">
          {{ 'storefront.product.of' | translate: { number: index() + 1, total: images().length } }}
        </p>
      }
    </div>
    @if (images().length > 1) {
      <div class="dots">
        @for (image of images(); track image.id; let i = $index) {
          <button
            type="button"
            [attr.aria-label]="'storefront.product.show' | translate: { number: i + 1 }"
            [attr.aria-current]="i === index() ? 'true' : null"
            (click)="show(i)"
          ></button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .frame {
      position: relative;
    }
    ul {
      display: flex;
      margin: 0;
      padding: 0;
      overflow-x: auto;
      list-style: none;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
    }
    li {
      display: grid;
      flex: 0 0 100%;
      scroll-snap-align: start;
    }
    app-product-stage {
      --r-l: 3.5rem;
      aspect-ratio: 1 / 1;
    }
    img {
      width: 90%;
      height: 100%;
      object-fit: contain;
    }
    .count {
      position: absolute;
      inset-inline-end: var(--space-3);
      top: var(--space-3);
      margin: 0;
      padding: var(--space-1) 0.625rem;
      border-radius: var(--r-pill);
      background: var(--bg);
      font-size: var(--fs-s);
      font-weight: var(--fw-semibold);
    }
    .dots {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
    }
    // A full-size target around a small dot.
    button {
      display: grid;
      place-items: center;
      width: var(--target);
      height: var(--target);
      border: 0;
      background: transparent;
    }
    button::after {
      content: '';
      width: 0.5rem;
      height: 0.5rem;
      border-radius: var(--r-pill);
      background: var(--line-strong);
    }
    button[aria-current]::after {
      width: 1.5rem;
      background: var(--brand-text);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPictures {
  readonly images = input.required<readonly ProductImage[]>();
  readonly backdrop = input<Backdrop>('stone');
  protected readonly pictureSet = pictureSet;

  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  /** Starts again at the first picture when the pictures change. */
  protected readonly index = linkedSignal({
    source: () => this.images(),
    computation: () => 0,
  });

  constructor() {
    effect(() => {
      this.images();
      this.strip().nativeElement.scrollTo?.({ left: 0 });
    });
  }

  protected follow(): void {
    const strip = this.strip().nativeElement;
    // The position counts downwards from 0 in a right-to-left language.
    this.index.set(Math.round(Math.abs(strip.scrollLeft) / Math.max(1, strip.clientWidth)));
  }

  protected show(index: number): void {
    const strip = this.strip().nativeElement;
    const direction = getComputedStyle(strip).direction === 'rtl' ? -1 : 1;
    strip.scrollTo({ left: direction * index * strip.clientWidth, behavior: 'smooth' });
    this.index.set(index);
  }
}
