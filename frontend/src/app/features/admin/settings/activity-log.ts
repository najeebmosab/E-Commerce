import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { FormatService } from '../../../core/i18n/format.service';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { Pagination } from '../../../shared/ui/display/pagination';
import { SettingsApi } from './settings.api';
import { ActivityEntry } from './settings.models';

const PAGE_SIZE = 20;

/** The actions that have words in every language. Any other code is shown as it is, so the page never breaks. */
export const KNOWN_ACTIONS: ReadonlySet<string> = new Set([
  'coupon.created',
  'coupon.updated',
  'customer.deactivated',
  'customer.reactivated',
  'inventory.adjusted',
  'order.cancelled',
  'order.expired',
  'order.refund_recorded',
  'order.status_changed',
  'payment.amount_mismatch',
  'payment.applied',
  'payment.refund_flagged',
  'product.created',
  'product.image_added',
  'product.image_removed',
  'product.image_repaired',
  'product.image_restored',
  'product.image_updated',
  'product.options_changed',
  'product.status_changed',
  'product.updated',
  'settings.updated',
  'variant.created',
  'variant.updated',
]);

const KNOWN_TARGETS: ReadonlySet<string> = new Set(['Coupon', 'Order', 'Product', 'ProductVariant', 'StoreSettings', 'User']);

/** The key of the sentence for an action, or null when the code has none. */
export function actionKey(action: string): string | null {
  return KNOWN_ACTIONS.has(action) ? `admin.activity.actions.${action.replace('.', '_')}` : null;
}

export function targetKey(type: string): string | null {
  return KNOWN_TARGETS.has(type) ? `admin.activity.targets.${type}` : null;
}

/** A short line from the stored details: the changed fields of a settings change, otherwise "name: value" pairs. */
export function detailsText(details: Record<string, unknown> | null): string {
  if (!details) {
    return '';
  }
  const changes = details['changes'];
  if (changes && typeof changes === 'object') {
    return Object.keys(changes).join(', ');
  }
  return Object.entries(details)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(' · ')
    .slice(0, 160);
}

/** The read-only activity of administrators and of the application itself, newest first (FR-LOG-01). */
@Component({
  selector: 'app-activity-log',
  imports: [RouterLink, TranslatePipe, DataList, DataCell, Pagination],
  template: `
    <p class="note">{{ 'admin.activity.note' | translate }}</p>
    <app-data-list
      label="admin.activity.title"
      [columns]="columns"
      [rows]="rows()"
      [trackBy]="id"
      [loading]="log.status() === 'loading'"
      [failed]="!!log.error()"
      emptyHeading="admin.activity.empty"
      (retry)="log.reload()"
    >
      <ng-template appDataCell="action" let-row>
        @if (actionKey(row.action); as key) {
          <b>{{ key | translate }}</b>
        } @else {
          <b><bdi dir="ltr">{{ row.action }}</bdi></b>
        }
      </ng-template>
      <ng-template appDataCell="target" let-row>
        @if (targetKey(row.targetType); as key) {
          {{ key | translate }}
        } @else {
          <bdi dir="ltr">{{ row.targetType }}</bdi>
        }
        @if (row.targetType === 'User') {
          <a [routerLink]="['/admin/customers', row.targetId]">{{ 'admin.activity.open' | translate }}</a>
        } @else if (row.targetType === 'Product') {
          <a [routerLink]="['/admin/products', row.targetId]">{{ 'admin.activity.open' | translate }}</a>
        } @else {
          <bdi dir="ltr">#{{ row.targetId }}</bdi>
        }
      </ng-template>
      <ng-template appDataCell="actor" let-row>
        @if (row.actorName) {
          <bdi>{{ row.actorName }}</bdi>
        } @else {
          {{ 'admin.activity.system' | translate }}
        }
      </ng-template>
      <ng-template appDataCell="details" let-row><bdi>{{ details(row) }}</bdi></ng-template>
      <ng-template appDataCell="when" let-row>{{ format.dateTime(date(row.createdAt)) }}</ng-template>
    </app-data-list>
    <app-pagination class="mt-3" [total]="total()" [pageSize]="pageSize" [(page)]="page" />
  `,
  styles: `
    .note {
      color: var(--muted);
      font-size: var(--fs-s);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityLog {
  private readonly api = inject(SettingsApi);
  protected readonly format = inject(FormatService);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly page = signal(1);
  protected readonly actionKey = actionKey;
  protected readonly targetKey = targetKey;

  protected readonly log = rxResource({
    params: () => ({ page: this.page() }),
    stream: ({ params }) => this.api.activity(params.page, PAGE_SIZE),
  });
  private readonly value = computed(() => (this.log.hasValue() ? this.log.value() : null));
  protected readonly rows = computed(() => this.value()?.items ?? []);
  protected readonly total = computed(() => this.value()?.totalItems ?? 0);
  protected readonly columns: readonly DataColumn[] = [
    { key: 'action', label: 'admin.activity.action', area: 'title' },
    { key: 'target', label: 'admin.activity.target', area: 'meta' },
    { key: 'actor', label: 'admin.activity.actor', area: 'meta' },
    { key: 'details', label: 'admin.activity.details', area: 'meta' },
    { key: 'when', label: 'admin.activity.when', area: 'meta' },
  ];
  protected readonly id = (row: ActivityEntry) => row.id;

  protected details(row: ActivityEntry): string {
    return detailsText(row.details);
  }

  protected date(value: string): Date {
    return new Date(value);
  }
}
