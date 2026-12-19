import { TestBed } from '@angular/core/testing';
import { testProviders } from '../../../../testing/providers';
import { SalesDay } from './dashboard.models';
import { SalesChart, barsFor } from './sales-chart';

const day = (date: string, net: number, orders = 0): SalesDay => ({
  date,
  grossRevenue: Math.max(net, 0),
  refundedAmount: net < 0 ? -net : 0,
  netRevenue: net,
  orderCount: orders,
});

describe('sales chart geometry', () => {
  it('draws one bar per day, upward for money in and downward for a negative day', () => {
    const { bars, zeroY } = barsFor([day('2026-12-17', 100), day('2026-12-18', 50), day('2026-12-19', -30)]);

    expect(bars).toHaveLength(3);
    expect(bars[0].y + bars[0].height).toBeCloseTo(zeroY);
    expect(bars[0].height).toBeCloseTo(bars[1].height * 2);
    expect(bars[2].negative).toBe(true);
    expect(bars[2].y).toBeCloseTo(zeroY);
    expect(bars.map((b) => b.x)).toEqual([...bars.map((b) => b.x)].sort((a, b) => a - b));
  });

  it('draws flat bars, not NaN, when nothing was sold', () => {
    const { bars } = barsFor([day('2026-12-18', 0), day('2026-12-19', 0)]);

    expect(bars.every((b) => b.height === 0 && Number.isFinite(b.x) && Number.isFinite(b.y))).toBe(true);
  });
});

describe('sales chart', () => {
  function render(days: SalesDay[]) {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    const fixture = TestBed.createComponent(SalesChart);
    fixture.componentRef.setInput('days', days);
    TestBed.tick();
    return fixture.nativeElement as HTMLElement;
  }

  it('is hidden from assistive technology and has the same numbers in a table', () => {
    const element = render([day('2026-12-18', 100, 2), day('2026-12-19', -30, 1)]);

    expect(element.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelectorAll('rect')).toHaveLength(2);

    element.querySelector<HTMLButtonElement>('[data-view=table]')!.click();
    TestBed.tick();

    expect(element.querySelector('svg')).toBeNull();
    const rows = [...element.querySelectorAll('[data-testid=sales-table] tbody tr')].map((r) => r.textContent!.replace(/\s+/g, ' ').trim());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('₪100.00');
    expect(rows[1]).toContain('-₪30.00');
    expect(element.querySelector('[data-view=table]')!.getAttribute('aria-pressed')).toBe('true');
  });
});
