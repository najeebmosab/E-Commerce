import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { FormatService } from '../../../core/i18n/format.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { AdminOrderSummary } from '../../../core/orders/orders.models';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { OrderStatusChips } from '../../../shared/ui/display/order-status';
import { Price } from '../../../shared/ui/display/price';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { failureKey } from '../catalog/server-errors';
import { CustomersApi } from './customers.api';
import { AdminCustomer } from './customers.models';

/**
 * PG-A06 detail: contact data and orders, and the one decision an administrator makes here. Deactivating
 * ends every session at once and is confirmed with its consequences stated; reactivating needs a new sign-in.
 */
@Component({
  selector: 'app-admin-customer-page',
  imports: [RouterLink, TranslatePipe, DataList, DataCell, OrderStatusChips, Price, StatusChip, Notice, ResourceState],
  template: `
    <a class="back" routerLink="/admin/customers"
      ><i class="bi bi-arrow-left flip-rtl" aria-hidden="true"></i> {{ 'admin.customers.back' | translate }}</a
    >
    @if (missing()) {
      <app-notice kind="warn" data-testid="customer-missing">{{ 'admin.customers.missing' | translate }}</app-notice>
    } @else {
      <app-resource-state
        skeleton="detail"
        [loading]="resource.status() === 'loading' && !detail()"
        [failed]="!!resource.error() && !detail()"
        (retry)="resource.reload()"
      >
        @if (detail(); as d) {
          <div class="head">
            <h1 #heading class="page-title" tabindex="-1"><bdi>{{ d.customer.fullName }}</bdi></h1>
            <app-status-chip
              data-testid="customer-state"
              [label]="d.customer.isActive ? 'admin.customers.active' : 'admin.customers.inactive'"
              [tone]="d.customer.isActive ? 'ok' : 'neutral'"
            />
          </div>
          @if (failure(); as key) {
            <app-notice kind="danger" data-testid="customer-failure">{{ key | translate }}</app-notice>
          }
          <section class="panel" aria-labelledby="contact-heading">
            <h2 id="contact-heading">{{ 'admin.customers.contact' | translate }}</h2>
            <dl class="facts">
              <div>
                <dt>{{ 'admin.customers.email' | translate }}</dt>
                <dd><bdi dir="ltr" data-testid="customer-email">{{ d.customer.email }}</bdi></dd>
              </div>
              <div>
                <dt>{{ 'admin.customers.phone' | translate }}</dt>
                <dd>
                  @if (d.customer.phone) {
                    <bdi dir="ltr">{{ d.customer.phone }}</bdi>
                  } @else {
                    {{ 'admin.customers.noPhone' | translate }}
                  }
                </dd>
              </div>
              <div>
                <dt>{{ 'admin.customers.language' | translate }}</dt>
                <dd>{{ 'admin.customers.languages.' + d.customer.language | translate }}</dd>
              </div>
              <div>
                <dt>{{ 'admin.customers.joined' | translate }}</dt>
                <dd>{{ format.date(date(d.customer.joinedAt)) }}</dd>
              </div>
              <div>
                <dt>{{ 'admin.customers.orders' | translate }}</dt>
                <dd data-testid="customer-order-count">{{ format.number(d.customer.orderCount) }}</dd>
              </div>
              @if (d.customer.deactivatedAt) {
                <div>
                  <dt>{{ 'admin.customers.deactivatedOn' | translate }}</dt>
                  <dd>{{ format.date(date(d.customer.deactivatedAt)) }}</dd>
                </div>
              }
            </dl>
            <p class="actions">
              @if (d.customer.isActive) {
                <button type="button" class="btn btn-outline-danger" data-action="deactivate" [disabled]="busy()" (click)="deactivate(d)">
                  {{ 'admin.customers.deactivate' | translate }}
                </button>
              } @else {
                <button type="button" class="btn btn-primary" data-action="reactivate" [disabled]="busy()" (click)="reactivate(d)">
                  {{ 'admin.customers.reactivate' | translate }}
                </button>
              }
            </p>
          </section>

          <section class="panel" aria-labelledby="orders-heading">
            <div class="row-head">
              <h2 id="orders-heading">{{ 'admin.customers.recentOrders' | translate }}</h2>
              @if (d.customer.orderCount > 0) {
                <a routerLink="/admin/orders" [queryParams]="{ customerId: d.customer.id }" data-testid="all-orders">{{
                  'admin.customers.allOrders' | translate: { count: d.customer.orderCount }
                }}</a>
              }
            </div>
            <app-data-list
              label="admin.customers.recentOrders"
              [columns]="columns"
              [rows]="d.recentOrders"
              [trackBy]="orderId"
              emptyHeading="admin.customers.noOrders"
            >
              <ng-template appDataCell="number" let-row>
                <a [routerLink]="['/admin/orders', row.orderNumber]"><bdi dir="ltr">{{ row.orderNumber }}</bdi></a>
              </ng-template>
              <ng-template appDataCell="total" let-row><app-price [amount]="row.total" /></ng-template>
              <ng-template appDataCell="status" let-row>
                <app-order-status [status]="row.status" [payment]="row.paymentStatus" />
              </ng-template>
              <ng-template appDataCell="placed" let-row>{{ format.dateTime(date(row.placedAt)) }}</ng-template>
            </app-data-list>
          </section>
        }
      </app-resource-state>
    }
  `,
  styles: `
    .back {
      display: inline-block;
      margin-block-end: var(--space-3);
    }
    .head,
    .row-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      margin-block-end: var(--space-3);
    }
    .panel {
      margin-block-end: var(--space-4);
    }
    h2 {
      margin: 0 0 var(--space-3);
      font-size: 1.125rem;
    }
    .row-head h2 {
      margin: 0;
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
      gap: var(--space-3);
      margin: 0;
    }
    dt {
      color: var(--muted);
      font-size: var(--fs-s);
      font-weight: 400;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .actions {
      margin: var(--space-4) 0 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCustomerPage {
  private readonly api = inject(CustomersApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  protected readonly format = inject(FormatService);
  protected readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('customerId') ?? '')), {
    requireSync: true,
  });

  protected readonly resource = rxResource({
    params: () => ({ id: this.id() }),
    stream: ({ params }) => this.api.get(params.id),
  });
  protected readonly detail = computed(() => (this.resource.hasValue() ? this.resource.value() : null));
  protected readonly missing = computed(() => {
    const error = this.resource.error();
    return error instanceof ApiError && error.status === 404;
  });
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly columns: readonly DataColumn[] = [
    { key: 'number', label: 'admin.orders.number', area: 'title' },
    { key: 'total', label: 'admin.orders.total', area: 'value' },
    { key: 'status', label: 'admin.orders.state', area: 'chip' },
    { key: 'placed', label: 'admin.orders.placed', area: 'meta' },
  ];
  protected readonly orderId = (row: AdminOrderSummary) => row.orderNumber;

  protected date(value: string): Date {
    return new Date(value);
  }

  protected async deactivate(detail: AdminCustomer): Promise<void> {
    const sure = await this.dialogs.confirm({
      title: 'admin.customers.deactivateTitle',
      message: 'admin.customers.deactivateMessage',
      confirmLabel: 'admin.customers.deactivate',
      destructive: true,
      params: { name: detail.customer.fullName },
    });
    if (sure) {
      this.run(this.api.deactivate(detail.customer.id), 'admin.customers.deactivated');
    }
  }

  protected async reactivate(detail: AdminCustomer): Promise<void> {
    const sure = await this.dialogs.confirm({
      title: 'admin.customers.reactivateTitle',
      message: 'admin.customers.reactivateMessage',
      confirmLabel: 'admin.customers.reactivate',
      params: { name: detail.customer.fullName },
    });
    if (sure) {
      this.run(this.api.reactivate(detail.customer.id), 'admin.customers.reactivated');
    }
  }

  private run(call: ReturnType<CustomersApi['get']>, saved: string): void {
    this.busy.set(true);
    this.failure.set(null);
    call.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.resource.value.set(updated);
        this.toasts.show(saved);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.failure.set(failureKey(error));
        this.resource.reload();
      },
    });
  }
}
