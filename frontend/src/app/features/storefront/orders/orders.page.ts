import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { smallPicture } from '../../../core/catalog/media';
import { FormatService } from '../../../core/i18n/format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { OrdersApi } from '../../../core/orders/orders.api';
import { OrderStatusChips } from '../../../shared/ui/display/order-status';
import { Pagination } from '../../../shared/ui/display/pagination';
import { Price } from '../../../shared/ui/display/price';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';

const PAGE_SIZE = 10;

/** PG-S06: the customer's own orders, newest first. */
@Component({
  selector: 'app-orders-page',
  imports: [RouterLink, TranslatePipe, OrderStatusChips, Pagination, Price, ResourceState],
  template: `
    <h1 class="page-title mb-3">{{ 'storefront.orders.title' | translate }}</h1>
    <app-resource-state
      skeleton="list"
      emptyIcon="bi-receipt"
      emptyHeading="storefront.orders.emptyHeading"
      emptyText="storefront.orders.emptyText"
      [loading]="orders.isLoading() && !orders.hasValue()"
      [failed]="!!orders.error()"
      [empty]="orders.hasValue() && orders.value().items.length === 0"
      (retry)="orders.reload()"
    >
      <a emptyAction routerLink="/products" class="btn btn-primary">{{
        'storefront.cart.browse' | translate
      }}</a>
      @if (orders.hasValue()) {
        <ul>
          @for (order of orders.value().items; track order.orderNumber) {
            <li class="panel tessel" data-testid="order-row">
              <span class="thumb">
                @if (order.firstItemImageUrl) {
                  <img [src]="small(order.firstItemImageUrl)" alt="" width="64" height="64" loading="lazy" />
                } @else {
                  <i class="bi bi-box-seam" aria-hidden="true"></i>
                }
              </span>
              <div class="about">
                <a [routerLink]="['/orders', order.orderNumber]" class="number" data-testid="order-link"
                  ><bdi dir="ltr">{{ order.orderNumber }}</bdi></a
                >
                <small>
                  {{ format.dateTime(date(order.placedAt)) }} ·
                  {{ 'storefront.orders.items' | translate: { count: order.itemCount } }}
                </small>
                <small
                  ><bdi>{{ order.firstItemName }}</bdi></small
                >
                <app-order-status [status]="order.status" [payment]="order.paymentStatus" />
              </div>
              <strong><app-price [amount]="order.total" /></strong>
            </li>
          }
        </ul>
        <app-pagination
          class="mt-3"
          [total]="orders.value().totalItems"
          [pageSize]="pageSize"
          [(page)]="page"
        />
      }
    </app-resource-state>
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
      gap: var(--space-3);
      align-items: start;
    }
    .thumb {
      display: grid;
      place-items: center;
      width: 4rem;
      height: 4rem;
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
      gap: var(--space-1);
      justify-items: start;
      overflow-wrap: anywhere;
    }
    small {
      color: var(--muted);
    }
    .number {
      display: inline-flex;
      align-items: center;
      min-height: var(--target);
      color: var(--ink);
      font-weight: var(--fw-bold);
    }
    strong {
      white-space: nowrap;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdersPage {
  private readonly api = inject(OrdersApi);
  private readonly language = inject(LanguageService);
  protected readonly format = inject(FormatService);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly page = signal(1);
  protected readonly small = smallPicture;
  protected readonly orders = rxResource({
    params: () => ({ page: this.page(), language: this.language.current().code }),
    stream: ({ params }) => this.api.list(params.page, PAGE_SIZE),
  });

  protected date(value: string): Date {
    return new Date(value);
  }
}
