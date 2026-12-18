import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { FormatService } from '../../../core/i18n/format.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { Coupon, CouponState } from '../../../core/orders/orders.models';
import { DataCell, DataColumn, DataList } from '../../../shared/ui/display/data-list';
import { Pagination } from '../../../shared/ui/display/pagination';
import { Price } from '../../../shared/ui/display/price';
import { ChipTone, StatusChip } from '../../../shared/ui/display/status-chip';
import { Notice } from '../../../shared/ui/feedback/notice';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { COUPON_TITLE_ID, CouponDialog } from './coupon-dialog';
import { CouponsApi } from './coupons.api';

const PAGE_SIZE = 20;
const TONES: Record<CouponState, ChipTone> = {
  active: 'ok',
  scheduled: 'brand',
  expired: 'neutral',
  inactive: 'neutral',
  exhausted: 'warn',
};

/** PG-A07: coupons. A change never reaches orders already placed. */
@Component({
  selector: 'app-admin-coupons-page',
  imports: [TranslatePipe, DataList, DataCell, Pagination, Price, StatusChip, Notice],
  template: `
    <div class="head">
      <h1 #heading class="page-title" tabindex="-1">{{ 'admin.coupons.title' | translate }}</h1>
      <button type="button" class="btn btn-primary" data-testid="add-coupon" (click)="edit(null)">
        {{ 'admin.coupons.add' | translate }}
      </button>
    </div>
    @if (failed()) {
      <app-notice kind="danger">{{ 'admin.coupons.saveFailed' | translate }}</app-notice>
    }
    <app-data-list
      label="admin.coupons.title"
      [columns]="columns"
      [rows]="rows()"
      [trackBy]="id"
      [loading]="coupons.status() === 'loading'"
      [failed]="!!coupons.error()"
      emptyHeading="admin.coupons.empty"
      (retry)="coupons.reload()"
    >
      <ng-template appDataCell="code" let-row>
        <b
          ><bdi dir="ltr">{{ row.code }}</bdi></b
        >
      </ng-template>
      <ng-template appDataCell="discount" let-row>
        @if (row.type === 'Percent') {
          <bdi dir="ltr">{{ row.value }}%</bdi>
        } @else {
          <app-price [amount]="row.value" />
        }
        @if (row.minSubtotal !== null) {
          <small>{{ 'admin.coupons.minShort' | translate }} <app-price [amount]="row.minSubtotal" /></small>
        }
      </ng-template>
      <ng-template appDataCell="usage" let-row>
        <span data-testid="coupon-usage">
          {{
            row.usageLimit === null
              ? ('admin.coupons.usedUnlimited' | translate: { count: row.redeemedCount })
              : ('admin.coupons.used' | translate: { count: row.redeemedCount, limit: row.usageLimit })
          }}
        </span>
      </ng-template>
      <ng-template appDataCell="dates" let-row>
        {{ format.date(date(row.startsAt)) }} – {{ format.date(date(row.endsAt)) }}
      </ng-template>
      <ng-template appDataCell="state" let-row>
        <app-status-chip [label]="'admin.coupons.state.' + row.state" [tone]="tone(row.state)" />
      </ng-template>
      <ng-template appDataCell="actions" let-row>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-action="edit"
          [attr.aria-label]="'admin.coupons.editNamed' | translate: { code: row.code }"
          (click)="edit(row)"
        >
          {{ 'admin.coupons.editShort' | translate }}
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-action="toggle"
          [disabled]="busy()"
          [attr.aria-label]="
            (row.isActive ? 'admin.coupons.deactivateNamed' : 'admin.coupons.activateNamed')
              | translate: { code: row.code }
          "
          (click)="toggle(row)"
        >
          {{ (row.isActive ? 'admin.coupons.deactivate' : 'admin.coupons.activate') | translate }}
        </button>
      </ng-template>
    </app-data-list>
    <app-pagination class="mt-3" [total]="total()" [pageSize]="pageSize" [(page)]="page" />
  `,
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      margin-block-end: var(--space-3);
    }
    small {
      display: block;
      color: var(--muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CouponsPage {
  private readonly api = inject(CouponsApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  protected readonly format = inject(FormatService);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly page = signal(1);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  protected readonly coupons = rxResource({
    params: () => ({ page: this.page() }),
    stream: ({ params }) => this.api.list(params.page, PAGE_SIZE),
  });
  protected readonly rows = computed(() => (this.coupons.hasValue() ? this.coupons.value().items : []));
  protected readonly total = computed(() => (this.coupons.hasValue() ? this.coupons.value().totalItems : 0));
  protected readonly columns: readonly DataColumn[] = [
    { key: 'code', label: 'admin.coupons.code', area: 'title' },
    { key: 'discount', label: 'admin.coupons.discount', area: 'value' },
    { key: 'state', label: 'admin.coupons.stateLabel', area: 'chip' },
    { key: 'usage', label: 'admin.coupons.usage', area: 'meta' },
    { key: 'dates', label: 'admin.coupons.validity', area: 'meta' },
    { key: 'actions', label: 'admin.products.actions', area: 'toolbar' },
  ];
  protected readonly id = (row: Coupon) => row.id;

  protected tone(state: CouponState): ChipTone {
    return TONES[state];
  }

  protected date(value: string): Date {
    return new Date(value);
  }

  protected edit(coupon: Coupon | null): void {
    const dialog = this.dialogs.open(CouponDialog, { titleId: COUPON_TITLE_ID });
    (dialog.componentInstance as CouponDialog).start(coupon);
    dialog.result.then(
      () => {
        this.toasts.show('admin.coupons.saved');
        this.coupons.reload();
      },
      () => undefined,
    );
  }

  protected toggle(coupon: Coupon): void {
    this.busy.set(true);
    this.failed.set(false);
    this.api
      .save(coupon.id, {
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        minSubtotal: coupon.minSubtotal,
        usageLimit: coupon.usageLimit,
        startsAt: coupon.startsAt,
        endsAt: coupon.endsAt,
        isActive: !coupon.isActive,
        rowVersion: coupon.rowVersion,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toasts.show('admin.coupons.saved');
          this.coupons.reload();
        },
        error: () => {
          this.busy.set(false);
          this.failed.set(true);
          this.coupons.reload();
        },
      });
  }
}
