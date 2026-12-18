import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { FormatService } from '../../../core/i18n/format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { OrdersApi } from '../../../core/orders/orders.api';
import { OrderLines } from '../../../shared/ui/display/order-lines';
import { OrderTotals } from '../../../shared/ui/display/order-totals';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';

/** The printable demonstration invoice, drawn from the order's own figures. Not a tax document. */
@Component({
  selector: 'app-invoice-page',
  imports: [RouterLink, TranslatePipe, OrderLines, OrderTotals, Notice, ResourceState],
  template: `
    <app-resource-state
      skeleton="list"
      [loading]="invoice.isLoading() && !invoice.hasValue()"
      [failed]="!!invoice.error()"
      (retry)="invoice.reload()"
    >
      @if (invoice.hasValue()) {
        @let i = invoice.value();
        <div class="tools no-print">
          <a [routerLink]="['/orders', i.order.orderNumber]" class="text-link">{{
            'storefront.orders.backToOrder' | translate
          }}</a>
          <button type="button" class="btn btn-primary" data-testid="print-invoice" (click)="print()">
            <i class="bi bi-printer" aria-hidden="true"></i>
            {{ 'storefront.invoice.print' | translate }}
          </button>
        </div>
        @if (i.isDemonstration) {
          <app-notice kind="warn" data-testid="demo-banner">{{
            'storefront.invoice.demo' | translate
          }}</app-notice>
        }
        <article class="sheet" data-testid="invoice" aria-labelledby="invoice-heading">
          <header>
            <div>
              <h1 id="invoice-heading">{{ 'storefront.invoice.title' | translate }}</h1>
              <p>
                <bdi dir="ltr" data-testid="invoice-number">{{ i.invoiceNumber }}</bdi
                ><br />
                {{ format.date(date(i.issuedAt)) }}
              </p>
            </div>
            @if (i.cancelledAt) {
              <p class="void" data-testid="invoice-cancelled">
                {{ 'storefront.invoice.cancelled' | translate: { date: format.date(date(i.cancelledAt)) } }}
              </p>
            }
          </header>
          <div class="parties">
            <section>
              <h2>{{ 'storefront.invoice.seller' | translate }}</h2>
              <p>
                <bdi>{{ i.sellerName }}</bdi
                ><br />
                <bdi>{{ i.sellerAddress }}</bdi
                ><br />
                <bdi dir="ltr">{{ i.sellerPhone }}</bdi
                ><br />
                <bdi dir="ltr">{{ i.sellerEmail }}</bdi>
              </p>
            </section>
            <section>
              <h2>{{ 'storefront.invoice.customer' | translate }}</h2>
              <p>
                <bdi>{{ i.customerName }}</bdi
                ><br />
                <bdi dir="ltr">{{ i.customerEmail }}</bdi
                ><br />
                <bdi>{{ i.order.address.street }}, {{ i.order.address.building }}</bdi
                ><br />
                <bdi>{{ i.order.address.city }}</bdi>
              </p>
            </section>
          </div>
          <p>
            {{ 'storefront.orders.order' | translate }}
            <bdi dir="ltr">{{ i.order.orderNumber }}</bdi> ·
            {{ 'common.order.method.' + i.order.paymentMethod | translate }}
          </p>
          <app-order-lines [lines]="i.order.lines" [pictures]="false" />
          <app-order-totals
            [subtotal]="i.order.subtotal"
            [discount]="i.order.discount"
            [couponCode]="i.order.couponCode"
            [deliveryFee]="i.order.deliveryFee"
            [total]="i.order.total"
            [taxRate]="i.order.taxRate"
            [taxAmount]="i.order.taxAmount"
            [taxIncluded]="i.order.taxIncluded"
          />
        </article>
      }
    </app-resource-state>
  `,
  styles: `
    .tools {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      margin-block-end: var(--space-3);
    }
    .sheet {
      display: grid;
      gap: var(--space-4);
      max-width: 48rem;
      margin-inline: auto;
      padding: var(--space-5);
      border: 1px solid var(--line);
      border-radius: var(--r-m);
      background: var(--surface);
    }
    header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--space-3);
    }
    h1 {
      margin: 0;
      font-size: var(--fs-2xl);
    }
    h2 {
      font-size: var(--fs-m);
      color: var(--muted);
    }
    p {
      margin: 0;
    }
    .parties {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
      gap: var(--space-4);
    }
    .void {
      color: var(--danger);
      font-weight: var(--fw-bold);
    }
    @media print {
      .sheet {
        border: 0;
        padding: 0;
        max-width: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicePage {
  private readonly api = inject(OrdersApi);
  private readonly language = inject(LanguageService);
  protected readonly format = inject(FormatService);
  private readonly number = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('orderNumber') ?? '')),
    { requireSync: true },
  );
  protected readonly invoice = rxResource({
    params: () => ({ number: this.number(), language: this.language.current().code }),
    stream: ({ params }) => this.api.invoice(params.number),
  });

  protected date(value: string): Date {
    return new Date(value);
  }

  protected print(): void {
    globalThis.print();
  }
}
