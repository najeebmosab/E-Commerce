import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { FormatService } from '../../../core/i18n/format.service';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { FilterChips } from '../../../shared/ui/display/filter-chips';
import { Pagination } from '../../../shared/ui/display/pagination';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { CustomersApi } from './customers.api';
import { AdminCustomerSummary, CustomerStatus } from './customers.models';

const PAGE_SIZE = 20;

/** PG-A06: customers, newest first, with search and an active or deactivated filter. */
@Component({
  selector: 'app-admin-customers-page',
  imports: [RouterLink, TranslatePipe, SearchBox, FilterChips, DataList, DataCell, Pagination, StatusChip],
  template: `
    <h1 #heading class="page-title mb-3" tabindex="-1">{{ 'admin.customers.title' | translate }}</h1>
    <app-search-box class="mb-3" label="admin.customers.search" [(value)]="typed" (searched)="search($event)" />
    <app-filter-chips
      class="mb-3"
      label="admin.customers.filter"
      [choices]="statusChoices"
      [selected]="status()"
      (selectedChange)="choose($event)"
    />
    <app-data-list
      label="admin.customers.title"
      [columns]="columns"
      [rows]="rows()"
      [trackBy]="id"
      [loading]="customers.status() === 'loading'"
      [failed]="!!customers.error()"
      [emptyHeading]="q() || status() ? 'admin.noMatch' : 'admin.customers.empty'"
      (retry)="customers.reload()"
    >
      <ng-template appDataCell="name" let-row>
        <a [routerLink]="['/admin/customers', row.id]" data-testid="customer-link"
          ><b><bdi>{{ row.fullName }}</bdi></b></a
        >
        <small><bdi dir="ltr">{{ row.email }}</bdi></small>
      </ng-template>
      <ng-template appDataCell="joined" let-row>{{ format.date(date(row.joinedAt)) }}</ng-template>
      <ng-template appDataCell="orders" let-row>{{ format.number(row.orderCount) }}</ng-template>
      <ng-template appDataCell="state" let-row>
        <app-status-chip
          [label]="row.isActive ? 'admin.customers.active' : 'admin.customers.inactive'"
          [tone]="row.isActive ? 'ok' : 'neutral'"
        />
      </ng-template>
    </app-data-list>
    <app-pagination class="mt-3" [total]="total()" [pageSize]="pageSize" [(page)]="page" />
  `,
  styles: `
    small {
      display: block;
      color: var(--muted);
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCustomersPage {
  private readonly api = inject(CustomersApi);
  protected readonly format = inject(FormatService);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly typed = signal('');
  protected readonly q = signal('');
  protected readonly status = signal<CustomerStatus>('');
  protected readonly page = signal(1);

  protected readonly customers = rxResource({
    params: () => ({ q: this.q(), status: this.status(), page: this.page() }),
    stream: ({ params }) => this.api.list({ ...params, pageSize: PAGE_SIZE }),
  });
  private readonly value = computed(() => (this.customers.hasValue() ? this.customers.value() : null));
  protected readonly rows = computed(() => this.value()?.items ?? []);
  protected readonly total = computed(() => this.value()?.totalItems ?? 0);

  protected readonly statusChoices = [
    { value: '', label: 'admin.customers.all' },
    { value: 'active', label: 'admin.customers.active' },
    { value: 'inactive', label: 'admin.customers.inactive' },
  ];
  protected readonly columns: readonly DataColumn[] = [
    { key: 'name', label: 'admin.customers.name', area: 'title' },
    { key: 'state', label: 'admin.customers.state', area: 'chip' },
    { key: 'orders', label: 'admin.customers.orders', area: 'value' },
    { key: 'joined', label: 'admin.customers.joined', area: 'meta' },
  ];
  protected readonly id = (row: AdminCustomerSummary) => row.id;

  protected search(q: string): void {
    this.q.set(q);
    this.page.set(1);
  }

  protected choose(status: string): void {
    this.status.set(status as CustomerStatus);
    this.page.set(1);
  }

  protected date(value: string): Date {
    return new Date(value);
  }
}
