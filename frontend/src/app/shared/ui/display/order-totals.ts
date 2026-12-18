import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Price } from './price';

/** The money of a quote or an order, as the server worked it out: never added up in the browser. */
@Component({
  selector: 'app-order-totals',
  imports: [TranslatePipe, Price],
  template: `
    <dl aria-live="polite">
      <div>
        <dt>{{ 'common.order.subtotal' | translate }}</dt>
        <dd data-testid="subtotal"><app-price [amount]="subtotal()" /></dd>
      </div>
      @if (discount() > 0) {
        <div>
          <dt>
            {{ 'common.order.discount' | translate }}
            @if (couponCode()) {
              <small
                >(<bdi dir="ltr">{{ couponCode() }}</bdi
                >)</small
              >
            }
          </dt>
          <dd data-testid="discount">−<app-price [amount]="discount()" /></dd>
        </div>
      }
      <div>
        <dt>{{ 'common.order.delivery' | translate }}</dt>
        <dd data-testid="delivery">
          @if (deliveryFee() === 0) {
            {{ 'common.order.free' | translate }}
          } @else {
            <app-price [amount]="deliveryFee()" />
          }
        </dd>
      </div>
      <div class="grand">
        <dt>{{ 'common.order.total' | translate }}</dt>
        <dd data-testid="total"><app-price [amount]="total()" /></dd>
      </div>
      @if (taxIncluded()) {
        <div class="tax">
          <dt>
            {{ 'common.order.taxIncluded' | translate: { rate: taxRate() } }}
          </dt>
          <dd data-testid="tax"><app-price [amount]="taxAmount()" /></dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host {
      display: block;
    }
    dl {
      margin: 0;
    }
    div {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--space-2);
      padding-block: var(--space-1);
    }
    dt {
      font-weight: var(--fw-regular);
    }
    dd {
      margin: 0;
    }
    small {
      color: var(--muted);
    }
    .grand {
      margin-block-start: var(--space-2);
      padding-block-start: var(--space-3);
      border-top: 1px solid var(--line);
      font-size: var(--fs-l);
      font-weight: var(--fw-bold);
    }
    .grand dt {
      font-weight: var(--fw-bold);
    }
    .tax {
      color: var(--muted);
      font-size: var(--fs-s);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderTotals {
  readonly subtotal = input.required<number>();
  readonly discount = input(0);
  readonly couponCode = input<string | null>(null);
  readonly deliveryFee = input.required<number>();
  readonly total = input.required<number>();
  readonly taxRate = input(0);
  readonly taxAmount = input(0);
  readonly taxIncluded = input(false);
}
