import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { FormatService } from '../../../core/i18n/format.service';
import { SalesDay } from './dashboard.models';

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 28, left: 12 };

export interface Bar {
  date: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** True when the day's net is below zero: the bar hangs under the axis. */
  negative: boolean;
  label: string;
}

/** Bar geometry for the net revenue of each day. Pure, so that it can be tested without a browser. */
export function barsFor(days: readonly SalesDay[]): { bars: Bar[]; zeroY: number } {
  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const top = Math.max(0, ...days.map((d) => d.netRevenue));
  const bottom = Math.min(0, ...days.map((d) => d.netRevenue));
  const span = top - bottom || 1;
  const scale = innerHeight / span;
  const zeroY = PAD.top + top * scale;
  const slot = days.length ? innerWidth / days.length : innerWidth;
  const width = Math.max(2, slot * 0.64);
  const bars = days.map((day, index) => {
    const height = Math.abs(day.netRevenue) * scale;
    return {
      date: day.date,
      x: PAD.left + slot * index + (slot - width) / 2,
      y: day.netRevenue >= 0 ? zeroY - height : zeroY,
      width,
      height,
      negative: day.netRevenue < 0,
      label: day.date,
    };
  });
  return { bars, zeroY };
}

/**
 * Daily net revenue as bars, drawn here as SVG (no chart library). The same numbers are in the table
 * view, which is the accessible form: the picture is hidden from screen readers.
 */
@Component({
  selector: 'app-sales-chart',
  imports: [TranslatePipe],
  template: `
    <div class="view" role="group" [attr.aria-label]="'admin.dashboard.view' | translate">
      <button type="button" class="btn btn-sm" [class.active]="!table()" [attr.aria-pressed]="!table()" data-view="chart" (click)="table.set(false)">
        {{ 'admin.dashboard.viewChart' | translate }}
      </button>
      <button type="button" class="btn btn-sm" [class.active]="table()" [attr.aria-pressed]="table()" data-view="table" (click)="table.set(true)">
        {{ 'admin.dashboard.viewTable' | translate }}
      </button>
    </div>
    @if (!table()) {
      <svg
        class="chart"
        data-testid="sales-chart"
        [attr.viewBox]="'0 0 ' + width + ' ' + height"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <line class="axis" [attr.x1]="0" [attr.x2]="width" [attr.y1]="geometry().zeroY" [attr.y2]="geometry().zeroY" />
        @for (bar of geometry().bars; track bar.date) {
          <rect
            class="bar"
            [class.negative]="bar.negative"
            [attr.x]="bar.x"
            [attr.y]="bar.y"
            [attr.width]="bar.width"
            [attr.height]="bar.height"
            rx="2"
          />
        }
        <text class="tick" [attr.x]="geometry().bars[0]?.x ?? 0" [attr.y]="height - 8">{{ first() }}</text>
        <text class="tick end" [attr.x]="width - 12" [attr.y]="height - 8" text-anchor="end">{{ last() }}</text>
      </svg>
    } @else {
      <div class="table-wrap">
        <table class="table table-sm" data-testid="sales-table">
          <caption class="visually-hidden">
            {{ 'admin.dashboard.tableCaption' | translate }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ 'admin.dashboard.day' | translate }}</th>
              <th scope="col">{{ 'admin.dashboard.gross' | translate }}</th>
              <th scope="col">{{ 'admin.dashboard.refunded' | translate }}</th>
              <th scope="col">{{ 'admin.dashboard.net' | translate }}</th>
              <th scope="col">{{ 'admin.dashboard.orders' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (day of days(); track day.date) {
              <tr>
                <th scope="row">{{ dayLabel(day.date) }}</th>
                <td><bdi dir="ltr">{{ format.money(day.grossRevenue) }}</bdi></td>
                <td><bdi dir="ltr">{{ format.money(day.refundedAmount) }}</bdi></td>
                <td [class.neg]="day.netRevenue < 0"><bdi dir="ltr">{{ format.money(day.netRevenue) }}</bdi></td>
                <td>{{ format.number(day.orderCount) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    .view {
      display: inline-flex;
      gap: var(--space-1);
      margin-block-end: var(--space-2);
    }
    .view .btn {
      border: 1px solid var(--line-strong);
      color: var(--ink-2);
    }
    .view .btn.active {
      background: var(--brand);
      border-color: var(--brand);
      color: var(--on-brand, #fff);
    }
    .chart {
      display: block;
      width: 100%;
      height: auto;
      max-height: 16rem;
      /* The geometry is computed left to right, and so are the two date labels' anchors. */
      direction: ltr;
    }
    .axis {
      stroke: var(--line-strong);
      stroke-width: 1;
    }
    .bar {
      fill: var(--brand);
    }
    .bar.negative {
      fill: var(--danger);
    }
    .tick {
      fill: var(--muted);
      font-size: 11px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    td.neg {
      color: var(--danger);
    }
    th[scope='row'] {
      font-weight: var(--fw-semibold);
      white-space: nowrap;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalesChart {
  readonly days = input.required<readonly SalesDay[]>();
  protected readonly format = inject(FormatService);
  protected readonly table = signal(false);
  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly geometry = computed(() => barsFor(this.days()));
  protected readonly first = computed(() => this.days()[0]?.date ?? '');
  protected readonly last = computed(() => this.days().at(-1)?.date ?? '');

  /** A day is a calendar date in the store's time zone, so it is shown as that date, not as a moment. */
  protected dayLabel(date: string): string {
    return this.format.date(new Date(`${date}T12:00:00Z`));
  }
}
