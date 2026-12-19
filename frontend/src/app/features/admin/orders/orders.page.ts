import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { FormatService } from '../../../core/i18n/format.service';
import { AdminOrderSummary } from '../../../core/orders/orders.models';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { FilterChips } from '../../../shared/ui/display/filter-chips';
import { OrderStatusChips } from '../../../shared/ui/display/order-status';
import { Pagination } from '../../../shared/ui/display/pagination';
import { Price } from '../../../shared/ui/display/price';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { Notice } from '../../../shared/ui/feedback/notice';
import { AdminOrdersApi } from './admin-orders.api';

const PAGE_SIZE = 20;
const STATUSES = ['PendingPayment', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'DeliveryFailed', 'Cancelled'];

/** PG-A05: every order, with the ones that need a refund one click away. */
@Component({
  selector: 'app-admin-orders-page',
  imports: [
    RouterLink,
    TranslatePipe,
    SearchBox,
    FilterChips,
    DataList,
    DataCell,
    OrderStatusChips,
    Pagination,
    Price,
    StatusChip,
    Notice,
  ],
  template: `
    <h1 class="page-title mb-3">{{ 'admin.orders.title' | translate }}</h1>
    @if (customerId()) {
      <app-notice kind="info" data-testid="customer-filter">
        {{ 'admin.orders.ofCustomer' | translate }}
        <button noticeAction type="button" class="btn btn-outline-secondary" (click)="customerId.set(''); page.set(1)">
          {{ 'admin.orders.clearCustomer' | translate }}
        </button>
      </app-notice>
    }
    <app-search-box
      class="mb-3"
      label="admin.orders.search"
      [(value)]="typed"
      (searched)="search($event)"
    />
    <app-filter-chips
      class="mb-2"
      label="admin.orders.filter"
      [choices]="statusChoices"
      [selected]="status()"
      (selectedChange)="choose($event)"
    />
    <app-filter-chips
      class="mb-3"
      label="admin.orders.filterRefund"
      [choices]="refundChoices"
      [selected]="refund() ? 'refund' : 'any'"
      (selectedChange)="refund.set($event === 'refund'); page.set(1)"
    />

    <app-data-list
      label="admin.orders.title"
      [columns]="columns"
      [rows]="rows()"
      [trackBy]="id"
      [loading]="orders.status() === 'loading'"
      [failed]="!!orders.error()"
      [emptyHeading]="q() ? 'admin.noMatch' : 'admin.orders.empty'"
      (retry)="orders.reload()"
    >
      <ng-template appDataCell="number" let-row>
        <a [routerLink]="['/admin/orders', row.orderNumber]" data-testid="admin-order-link"
          ><bdi dir="ltr">{{ row.orderNumber }}</bdi></a
        >
      </ng-template>
      <ng-template appDataCell="customer" let-row>
        <span class="words">
          <b
            ><bdi>{{ row.customerName }}</bdi></b
          >
          <small
            ><bdi dir="ltr">{{ row.customerEmail }}</bdi></small
          >
        </span>
      </ng-template>
      <ng-template appDataCell="total" let-row><app-price [amount]="row.total" /></ng-template>
      <ng-template appDataCell="status" let-row>
        <app-order-status [status]="row.status" [payment]="row.paymentStatus" />
        @if (row.needsRefund) {
          <app-status-chip tone="danger" label="admin.orders.needsRefund" />
        }
      </ng-template>
      <ng-template appDataCell="placed" let-row>{{ format.dateTime(date(row.placedAt)) }}</ng-template>
    </app-data-list>

    <app-pagination class="mt-3" [total]="total()" [pageSize]="pageSize" [(page)]="page" />
  `,
  styles: `
    .words {
      display: grid;
      gap: 0.125rem;
    }
    small {
      color: var(--muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOrdersPage {
  private readonly api = inject(AdminOrdersApi);
  protected readonly format = inject(FormatService);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly typed = signal('');
  protected readonly q = signal('');
  protected readonly status = signal('');
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  /** The address can arrive here from the dashboard (refunds owed) or from a customer's page (their orders). */
  protected readonly refund = signal(this.query.get('needsRefund') === 'true');
  protected readonly customerId = signal(this.query.get('customerId') ?? '');
  protected readonly page = signal(1);

  protected readonly orders = rxResource({
    params: () => ({
      q: this.q(),
      status: this.status(),
      needsRefund: this.refund(),
      customerId: this.customerId(),
      page: this.page(),
    }),
    stream: ({ params }) =>
      this.api.list({ ...params, paymentStatus: '', pageSize: PAGE_SIZE }),
  });
  private readonly value = computed(() => (this.orders.hasValue() ? this.orders.value() : null));
  protected readonly rows = computed(() => this.value()?.items ?? []);
  protected readonly total = computed(() => this.value()?.totalItems ?? 0);

  protected readonly statusChoices = [
    { value: '', label: 'admin.orders.allStatuses' },
    ...STATUSES.map((value) => ({ value, label: 'common.order.status.' + value })),
  ];
  protected readonly refundChoices = [
    { value: 'any', label: 'admin.orders.anyRefund' },
    { value: 'refund', label: 'admin.orders.needsRefund' },
  ];
  protected readonly columns: readonly DataColumn[] = [
    { key: 'number', label: 'admin.orders.number', area: 'title' },
    { key: 'customer', label: 'admin.orders.customer', area: 'meta' },
    { key: 'total', label: 'admin.orders.total', area: 'value' },
    { key: 'status', label: 'admin.orders.state', area: 'chip' },
    { key: 'placed', label: 'admin.orders.placed', area: 'meta' },
  ];
  protected readonly id = (row: AdminOrderSummary) => row.orderNumber;

  protected search(q: string): void {
    this.q.set(q);
    this.page.set(1);
  }

  protected choose(status: string): void {
    this.status.set(status);
    this.page.set(1);
  }

  protected date(value: string): Date {
    return new Date(value);
  }
}
