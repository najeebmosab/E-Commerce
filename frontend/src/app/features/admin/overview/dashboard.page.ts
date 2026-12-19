import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../../core/auth/auth.service';
import { FormatService } from '../../../core/i18n/format.service';
import { AdminOrderSummary } from '../../../core/orders/orders.models';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { FilterChips } from '../../../shared/ui/display/filter-chips';
import { OrderStatusChips } from '../../../shared/ui/display/order-status';
import { Price } from '../../../shared/ui/display/price';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { EmptyState } from '../../../shared/ui/feedback/empty-state';
import { ErrorState } from '../../../shared/ui/feedback/error-state';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { Skeleton } from '../../../shared/ui/feedback/skeleton';
import { SignOutButton } from '../../../shared/ui/sign-out-button';
import { DashboardApi } from './dashboard.api';
import { SalesPeriod } from './dashboard.models';
import { SalesChart } from './sales-chart';

/**
 * PG-A01: the administrator's overview. Totals are for all time and say so; the chart has its own
 * period of 7 or 30 days. Every figure is computed by the server, by the day the money was collected.
 */
@Component({
  selector: 'app-admin-dashboard-page',
  imports: [
    RouterLink,
    TranslatePipe,
    DataList,
    DataCell,
    FilterChips,
    OrderStatusChips,
    Price,
    StatusChip,
    EmptyState,
    ErrorState,
    Notice,
    ResourceState,
    Skeleton,
    SalesChart,
    SignOutButton,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPage {
  private readonly api = inject(DashboardApi);
  protected readonly auth = inject(AuthService);
  protected readonly format = inject(FormatService);

  protected readonly period = signal<SalesPeriod>(7);
  protected readonly periodChoices = [
    { value: '7', label: 'admin.dashboard.days7' },
    { value: '30', label: 'admin.dashboard.days30' },
  ];

  protected readonly summary = rxResource({ stream: () => this.api.summary() });
  protected readonly sales = rxResource({
    params: () => ({ days: this.period() }),
    stream: ({ params }) => this.api.sales(params.days),
  });
  protected readonly data = computed(() => (this.summary.hasValue() ? this.summary.value() : null));
  protected readonly series = computed(() => (this.sales.hasValue() ? this.sales.value() : null));
  /** Nothing has been sold or collected yet: the figures are zeros, and the page says so instead of drawing them. */
  protected readonly noSales = computed(() => {
    const data = this.data();
    return !!data && data.totalOrders === 0 && data.grossRevenue === 0 && data.refundedAmount === 0;
  });

  protected readonly orderColumns: readonly DataColumn[] = [
    { key: 'number', label: 'admin.orders.number', area: 'title' },
    { key: 'customer', label: 'admin.orders.customer', area: 'meta' },
    { key: 'total', label: 'admin.orders.total', area: 'value' },
    { key: 'status', label: 'admin.orders.state', area: 'chip' },
    { key: 'placed', label: 'admin.orders.placed', area: 'meta' },
  ];
  protected readonly orderId = (row: AdminOrderSummary) => row.orderNumber;

  protected choose(value: string): void {
    this.period.set(value === '30' ? 30 : 7);
  }

  protected date(value: string): Date {
    return new Date(value);
  }
}
