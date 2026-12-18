import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  OrderStatus,
  PaymentStatus,
  orderTone,
  paymentTone,
} from '../../../core/orders/orders.models';
import { StatusChip } from './status-chip';

/** The two states of an order in words: where it is, and whether it is paid. */
@Component({
  selector: 'app-order-status',
  imports: [StatusChip],
  template: `
    <app-status-chip [label]="'common.order.status.' + status()" [tone]="statusTone()" />
    <app-status-chip [label]="'common.order.payment.' + payment()" [tone]="payTone()" />
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--space-1);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderStatusChips {
  readonly status = input.required<OrderStatus>();
  readonly payment = input.required<PaymentStatus>();
  protected readonly statusTone = computed(() => orderTone(this.status()));
  protected readonly payTone = computed(() => paymentTone(this.payment()));
}
