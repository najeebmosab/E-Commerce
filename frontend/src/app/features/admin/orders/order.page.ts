import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { FormatService } from '../../../core/i18n/format.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { AdminOrder, AdminPaymentAttempt, OrderStatus } from '../../../core/orders/orders.models';
import { OrderLines } from '../../../shared/ui/display/order-lines';
import { OrderStatusChips } from '../../../shared/ui/display/order-status';
import { OrderTotals } from '../../../shared/ui/display/order-totals';
import { Price } from '../../../shared/ui/display/price';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminOrdersApi } from './admin-orders.api';
import { REASON_TITLE_ID, ReasonDialog, ReasonOptions } from './reason-dialog';

const KNOWN = ['concurrency_conflict', 'invalid_transition', 'refund_not_applicable', 'validation_failed', 'rate_limited', 'network_error'];

/** PG-A05: one order for the administrator: status actions, payment state, refunds, history. */
@Component({
  selector: 'app-admin-order-page',
  imports: [
    RouterLink,
    TranslatePipe,
    OrderLines,
    OrderStatusChips,
    OrderTotals,
    Price,
    StatusChip,
    Notice,
    ResourceState,
  ],
  templateUrl: './order.page.html',
  styleUrl: './order.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOrderPage {
  private readonly api = inject(AdminOrdersApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  protected readonly format = inject(FormatService);
  protected readonly orderNumber = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('orderNumber') ?? '')),
    { requireSync: true },
  );

  protected readonly resource = rxResource({
    params: () => ({ number: this.orderNumber() }),
    stream: ({ params }) => this.api.get(params.number),
  });
  protected readonly detail = computed(() => (this.resource.hasValue() ? this.resource.value() : null));
  protected readonly missing = computed(() => {
    const error = this.resource.error();
    return error instanceof ApiError && error.status === 404;
  });
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);
  /** The statuses with their own button; cancelling has its own action. */
  protected readonly moves = computed(
    () => this.detail()?.allowedStatuses.filter((status) => status !== 'Cancelled') ?? [],
  );
  protected readonly canCancel = computed(() => this.detail()?.allowedStatuses.includes('Cancelled') ?? false);

  protected date(value: string): Date {
    return new Date(value);
  }

  protected async move(detail: AdminOrder, status: OrderStatus): Promise<void> {
    const reason = await this.ask({
      title: 'admin.orders.moveTitle',
      message: 'admin.orders.moveMessage',
      label: 'admin.orders.reason',
      confirmLabel: 'admin.orders.move.' + status,
      required: status === 'DeliveryFailed',
    });
    if (reason !== null) {
      this.run(this.api.setStatus(detail.order.orderNumber, status, reason || null, detail.rowVersion));
    }
  }

  protected async cancel(detail: AdminOrder): Promise<void> {
    const reason = await this.ask({
      title: 'admin.orders.cancelTitle',
      message: 'admin.orders.cancelMessage',
      label: 'admin.orders.reason',
      confirmLabel: 'admin.orders.cancelConfirm',
      required: false,
      destructive: true,
    });
    if (reason !== null) {
      this.run(this.api.cancel(detail.order.orderNumber, reason || null, detail.rowVersion));
    }
  }

  protected async refund(detail: AdminOrder, attempt: AdminPaymentAttempt): Promise<void> {
    const note = await this.ask({
      title: 'admin.orders.refundTitle',
      message: 'admin.orders.refundMessage',
      label: 'admin.orders.refundNote',
      confirmLabel: 'admin.orders.refundConfirm',
      required: true,
    });
    if (note) {
      this.run(this.api.refund(detail.order.orderNumber, attempt.id, note));
    }
  }

  private ask(options: ReasonOptions): Promise<string | null> {
    const dialog = this.dialogs.open(ReasonDialog, { titleId: REASON_TITLE_ID });
    (dialog.componentInstance as ReasonDialog).start(options);
    return dialog.result.then(
      (text: string) => text,
      () => null,
    );
  }

  private run(call: ReturnType<AdminOrdersApi['get']>): void {
    this.busy.set(true);
    this.failure.set(null);
    call.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.resource.value.set(updated);
        this.toasts.show('admin.orders.saved');
      },
      error: (error: unknown) => {
        this.busy.set(false);
        const code = error instanceof ApiError ? error.code : '';
        this.failure.set(KNOWN.includes(code) ? code : 'unknown');
        // Someone else may have changed the order: show what it is now.
        this.resource.reload();
      },
    });
  }
}
