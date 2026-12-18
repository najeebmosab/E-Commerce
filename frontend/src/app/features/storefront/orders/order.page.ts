import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '../../../core/api/api-error';
import { FormatService } from '../../../core/i18n/format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { OrdersApi } from '../../../core/orders/orders.api';
import { Order } from '../../../core/orders/orders.models';
import { OrderLines } from '../../../shared/ui/display/order-lines';
import { OrderStatusChips } from '../../../shared/ui/display/order-status';
import { OrderTotals } from '../../../shared/ui/display/order-totals';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';

/** PG-S07: one order, as it was placed, with what the customer may still do. */
@Component({
  selector: 'app-order-page',
  imports: [RouterLink, TranslatePipe, OrderLines, OrderStatusChips, OrderTotals, Notice, ResourceState],
  templateUrl: './order.page.html',
  styleUrl: './order.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderPage {
  private readonly api = inject(OrdersApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);
  protected readonly format = inject(FormatService);

  private readonly route = inject(ActivatedRoute);
  protected readonly orderNumber = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('orderNumber') ?? '')),
    { requireSync: true },
  );
  /** Set by checkout, so the page can say the order was placed. */
  protected readonly placed = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('placed'))),
    { requireSync: true },
  );

  protected readonly order = rxResource({
    params: () => ({ number: this.orderNumber(), language: this.language.current().code }),
    stream: ({ params }) => this.api.get(params.number),
  });
  protected readonly current = computed(() => (this.order.hasValue() ? this.order.value() : null));
  protected readonly missing = computed(() => {
    const error = this.order.error();
    return error instanceof ApiError && error.status === 404;
  });
  protected readonly cancelling = signal(false);
  protected readonly cancelFailed = signal(false);

  protected date(value: string): Date {
    return new Date(value);
  }

  protected async cancel(order: Order): Promise<void> {
    const sure = await this.dialogs.confirm({
      title: 'storefront.orders.cancelTitle',
      message: 'storefront.orders.cancelMessage',
      confirmLabel: 'storefront.orders.cancelConfirm',
      cancelLabel: 'storefront.orders.cancelKeep',
      destructive: true,
      params: { number: order.orderNumber },
    });
    if (!sure) {
      return;
    }
    this.cancelling.set(true);
    this.cancelFailed.set(false);
    this.api.cancel(order.orderNumber).subscribe({
      next: (updated) => {
        this.cancelling.set(false);
        this.order.value.set(updated);
        this.toasts.show('storefront.orders.cancelled');
      },
      error: () => {
        this.cancelling.set(false);
        this.cancelFailed.set(true);
        // Whatever the reason, show what the order is now.
        this.order.reload();
      },
    });
  }
}
