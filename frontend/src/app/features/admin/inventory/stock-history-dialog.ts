import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { FormatService } from '../../../core/i18n/format.service';
import { Pagination } from '../../../shared/ui/display/pagination';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { InventoryApi } from './inventory.api';
import { InventoryRow } from './inventory.models';

export const HISTORY_TITLE_ID = 'stock-history-title';

const PAGE_SIZE = 10;

/** Every change to the stock of one variant, newest first. */
@Component({
  selector: 'app-stock-history-dialog',
  imports: [TranslatePipe, SheetFrame, ResourceState, Pagination],
  template: `
    <app-sheet-frame
      title="admin.inventory.historyTitle"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (row(); as variant) {
        <p class="subject">
          <b
            ><bdi>{{ variant.productName }}</bdi></b
          >
          @if (variant.options) {
            <span
              ><bdi>{{ variant.options }}</bdi></span
            >
          }
          <small
            ><bdi dir="ltr">{{ variant.sku }}</bdi></small
          >
        </p>
      }
      <app-resource-state
        skeleton="list"
        [loading]="history.isLoading()"
        [failed]="!!history.error()"
        [empty]="!lines().length"
        emptyHeading="admin.inventory.noHistory"
        (retry)="history.reload()"
      >
        <ol [attr.aria-label]="'admin.inventory.historyTitle' | translate">
          @for (line of lines(); track line.id) {
            <li>
              <bdi dir="ltr" class="change" [class.down]="line.quantityChange < 0">{{
                signed(line.quantityChange)
              }}</bdi>
              <span class="what">
                <b>{{ 'admin.inventory.type.' + line.type | translate }}</b>
                @if (line.orderNumber) {
                  <bdi dir="ltr">{{ line.orderNumber }}</bdi>
                }
                @if (line.note) {
                  <span
                    ><bdi>{{ line.note }}</bdi></span
                  >
                }
                <small>
                  <time [attr.datetime]="line.createdAt">{{ when(line.createdAt) }}</time>
                  @if (line.actorName) {
                    · <bdi>{{ line.actorName }}</bdi>
                  }
                </small>
              </span>
              <span class="after">
                <span class="visually-hidden">{{ 'admin.inventory.after' | translate }}: </span>
                {{ line.quantityAfter }}
              </span>
            </li>
          }
        </ol>
      </app-resource-state>
      <app-pagination class="mt-3" [total]="total()" [pageSize]="pageSize" [(page)]="page" />
    </app-sheet-frame>
  `,
  styles: `
    .subject,
    .what {
      display: grid;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    small {
      color: var(--muted);
    }
    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: minmax(3.5rem, auto) minmax(0, 1fr) auto;
      gap: var(--space-3);
      align-items: center;
      padding-block: 0.625rem;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    .change,
    .after {
      font-family: var(--f-display);
      font-weight: var(--fw-bold);
    }
    .change {
      color: var(--ok);
    }
    .change.down {
      color: var(--danger);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockHistoryDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(InventoryApi);
  private readonly format = inject(FormatService);

  readonly titleId = HISTORY_TITLE_ID;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly row = signal<InventoryRow | null>(null);
  protected readonly page = signal(1);
  protected readonly history = rxResource({
    params: () => {
      const row = this.row();
      return row ? { variantId: row.variantId, page: this.page() } : undefined;
    },
    stream: ({ params }) => this.api.movements(params.variantId, params.page, PAGE_SIZE),
  });
  protected readonly lines = computed(() =>
    this.history.hasValue() ? this.history.value().items : [],
  );
  protected readonly total = computed(() =>
    this.history.hasValue() ? this.history.value().totalItems : 0,
  );

  /** Called by whoever opens the dialog. */
  start(row: InventoryRow): void {
    this.row.set(row);
  }

  protected signed(change: number): string {
    return change > 0 ? `+${change}` : `−${-change}`;
  }

  protected when(at: string): string {
    return this.format.dateTime(new Date(at));
  }
}
