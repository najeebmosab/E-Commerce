import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { smallPicture } from '../../../core/catalog/media';
import { FormatService } from '../../../core/i18n/format.service';
import { OrderLine } from '../../../core/orders/orders.models';
import { Price } from './price';

/** The lines of an order as they were when it was placed: names and prices are snapshots. */
@Component({
  selector: 'app-order-lines',
  imports: [TranslatePipe, Price],
  template: `
    <ul>
      @for (line of lines(); track line.variantId) {
        <li data-testid="order-line">
          <span class="thumb">
            @if (line.imageUrl && pictures()) {
              <img [src]="small(line.imageUrl)" alt="" width="56" height="56" loading="lazy" />
            } @else {
              <i class="bi bi-box-seam" aria-hidden="true"></i>
            }
          </span>
          <span class="about">
            <b
              ><bdi>{{ line.productName }}</bdi></b
            >
            @if (line.options) {
              <small
                ><bdi>{{ line.options }}</bdi></small
              >
            }
            <small>
              {{ 'common.order.lineEach' | translate: { price: format.money(line.unitPrice), count: line.quantity } }}
              @if (line.sku) {
                · <bdi dir="ltr">{{ line.sku }}</bdi>
              }
            </small>
          </span>
          <strong><app-price [amount]="line.lineTotal" /></strong>
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--space-3);
    }
    .thumb {
      display: grid;
      place-items: center;
      width: 3.5rem;
      height: 3.5rem;
      overflow: hidden;
      background: var(--surface-2);
      border-radius: var(--r-s);
      color: var(--muted);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .about {
      display: grid;
      gap: 0.125rem;
      overflow-wrap: anywhere;
    }
    small {
      color: var(--muted);
      font-size: var(--fs-s);
    }
    strong {
      white-space: nowrap;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderLines {
  protected readonly format = inject(FormatService);
  readonly lines = input.required<readonly OrderLine[]>();
  /** Off for the printed invoice, which has no pictures. */
  readonly pictures = input(true);
  protected readonly small = smallPicture;
}
