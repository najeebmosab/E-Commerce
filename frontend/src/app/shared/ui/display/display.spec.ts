import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { testProviders } from '../../../../testing/providers';
import { DataCell, DataColumn, DataList } from './data-list';
import { FilterChips } from './filter-chips';
import { FilterTag } from './filter-tag';
import { Pagination } from './pagination';
import { Price } from './price';
import { ProductCard } from './product-card';
import { ProductStage } from './product-stage';
import { SearchBox } from './search-box';
import { StatusChip } from './status-chip';
import { StockIndicator } from './stock-indicator';
import { Tabs } from './tabs';

interface Row {
  id: number;
  name: string;
  total: string;
}

@Component({
  imports: [DataList, DataCell],
  template: `
    <app-data-list
      label="list.label"
      [columns]="columns"
      [rows]="rows()"
      [trackBy]="id"
      [loading]="loading()"
      [failed]="failed()"
      (retry)="retries = retries + 1"
    >
      <ng-template appDataCell="name" let-row>{{ row.name }}</ng-template>
      <ng-template appDataCell="total" let-row>{{ row.total }}</ng-template>
      <ng-template appDataCell="placed" let-row>today</ng-template>
    </app-data-list>
  `,
})
class ListHost {
  readonly columns: DataColumn[] = [
    { key: 'name', label: 'col.name', area: 'title' },
    { key: 'total', label: 'col.total', area: 'value' },
    { key: 'placed', label: 'col.placed', area: 'meta' },
  ];
  readonly rows = signal<Row[]>([
    { id: 1, name: 'Lamp', total: '₪249' },
    { id: 2, name: 'Mug', total: '₪59' },
  ]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly id = (row: Row) => row.id;
  retries = 0;
}

@Component({ template: '' })
class Blank {}

describe('display components', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [...testProviders, provideRouter([{ path: '**', component: Blank }])],
    }),
  );

  async function render<T>(type: new () => T, inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(type);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('writes a price in shekels, isolated left to right', async () => {
    const { element } = await render(Price, { amount: 1234.5 });

    const bdi = element.querySelector('bdi')!;
    expect(bdi.getAttribute('dir')).toBe('ltr');
    expect(bdi.textContent).toBe('₪1,234.50');
  });

  it('puts a picture on the chosen backdrop with its description', async () => {
    const { element } = await render(ProductStage, {
      backdrop: 'sun',
      image: 'lamp.png',
      alt: 'A lamp',
    });

    expect(element.getAttribute('data-backdrop')).toBe('sun');
    expect(element.querySelector('img')?.getAttribute('alt')).toBe('A lamp');
  });

  it('states a status in words as well as colour', async () => {
    const { element } = await render(StatusChip, { label: 'status.paid', tone: 'ok' });

    expect(element.textContent!.trim()).toBe('status.paid');
    expect(element.getAttribute('data-tone')).toBe('ok');
  });

  it.each([
    [0, 'out'],
    [1, 'low'],
    [5, 'low'],
    [6, 'in'],
  ])('shows a stock of %i as "%s"', async (quantity, level) => {
    const { element } = await render(StockIndicator, { quantity });

    expect(element.getAttribute('data-level')).toBe(level);
    expect(element.textContent!.trim()).toBe(`common.ui.stock.${level}`);
  });

  it('makes a product card a single link named after the product', async () => {
    const { element } = await render(ProductCard, {
      name: 'Dome lamp',
      brand: 'Tessel',
      price: 249,
      quantity: 3,
      link: '/products',
    });

    const links = element.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].textContent!.trim()).toBe('Dome lamp');
    expect(element.querySelector('h3')).not.toBeNull();
  });

  it('shows a product card without a link when there is no page for it', async () => {
    const { element } = await render(ProductCard, { name: 'Mug', price: 59, quantity: 0 });

    expect(element.querySelector('a')).toBeNull();
  });

  it('reports typing and Enter from the search box, which has a name', async () => {
    const { fixture, element } = await render(SearchBox, { label: 'search.products' });
    const searches: string[] = [];
    fixture.componentInstance.searched.subscribe((value) => searches.push(value));
    const input = element.querySelector('input')!;

    input.value = ' lamp ';
    input.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));

    expect(fixture.componentInstance.value()).toBe(' lamp ');
    expect(searches).toEqual(['lamp']);
    expect(element.querySelector('label')?.textContent).toContain('search.products');
    expect(element.querySelector('form')?.getAttribute('role')).toBe('search');
  });

  it('marks the chosen filter chip as pressed', async () => {
    const { fixture, element } = await render(FilterChips, {
      label: 'filter.status',
      selected: 'all',
      choices: [
        { value: 'all', label: 'f.all', count: 13 },
        { value: 'draft', label: 'f.draft' },
      ],
    });
    const pressed = () =>
      [...element.querySelectorAll('button')].map((b) => b.getAttribute('aria-pressed'));
    expect(pressed()).toEqual(['true', 'false']);

    element.querySelectorAll('button')[1].click();
    await fixture.whenStable();

    expect(fixture.componentInstance.selected()).toBe('draft');
    expect(pressed()).toEqual(['false', 'true']);
    expect(element.querySelector('[role=group]')?.getAttribute('aria-label')).toBe('filter.status');
  });

  it('removes a filter tag, with a name that says so', async () => {
    const { fixture, element } = await render(FilterTag, { label: 'Lighting' });
    let removed = 0;
    fixture.componentInstance.removed.subscribe(() => removed++);

    element.querySelector('button')!.click();

    expect(removed).toBe(1);
    expect(element.querySelector('button')?.getAttribute('aria-label')).toBe(
      'common.ui.removeFilter',
    );
  });

  it('marks the tab of the current address', async () => {
    await RouterTestingHarness.create('/orders?view=open');
    const { element } = await render(Tabs, {
      label: 'tabs.label',
      tabs: [
        { label: 't.all', link: '/orders' },
        { label: 't.open', link: '/orders', queryParams: { view: 'open' } },
      ],
    });

    const current = element.querySelectorAll('[aria-current=page]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent!.trim()).toBe('t.open');
  });

  it('pages through results and stops at both ends', async () => {
    const { fixture, element } = await render(Pagination, { total: 13, pageSize: 8 });
    const button = (which: string) =>
      element.querySelector<HTMLButtonElement>(`[data-page=${which}]`)!;
    expect(button('previous').disabled).toBe(true);

    button('next').click();
    await fixture.whenStable();

    expect(fixture.componentInstance.page()).toBe(2);
    expect(button('next').disabled).toBe(true);
    expect(button('previous').disabled).toBe(false);
  });

  it('shows no pagination for an empty list', async () => {
    const { element } = await render(Pagination, { total: 0 });

    expect(element.querySelector('nav')).toBeNull();
  });

  describe('data list', () => {
    const original = window.matchMedia;
    afterEach(() => (window.matchMedia = original));

    function screen(desktop: boolean) {
      window.matchMedia = ((query: string) => ({
        matches: desktop,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })) as unknown as typeof window.matchMedia;
    }

    it('is a table with column headings on a wide screen', async () => {
      screen(true);
      const { element } = await render(ListHost);

      expect(element.querySelector('ul')).toBeNull();
      expect(element.querySelector('table')?.getAttribute('aria-label')).toBe('list.label');
      expect([...element.querySelectorAll('th')].map((th) => th.textContent!.trim())).toEqual([
        'col.name',
        'col.total',
        'col.placed',
      ]);
      expect(element.querySelectorAll('tbody tr')).toHaveLength(2);
    });

    it('is a list of cards that name their values on a phone', async () => {
      screen(false);
      const { element } = await render(ListHost);

      expect(element.querySelector('table')).toBeNull();
      const cards = element.querySelectorAll('li');
      expect(cards).toHaveLength(2);
      expect(cards[0].textContent).toContain('Lamp');
      expect(cards[0].querySelector('.meta')?.textContent).toContain('col.placed:');
      expect(cards[0].querySelector('.value')?.textContent).toContain('col.total:');
    });

    it('shows loading, error and empty states instead of rows', async () => {
      screen(false);
      const { fixture, element } = await render(ListHost);
      const host = fixture.componentInstance;

      host.loading.set(true);
      await fixture.whenStable();
      expect(element.querySelector('app-skeleton')).not.toBeNull();

      host.loading.set(false);
      host.failed.set(true);
      await fixture.whenStable();
      element.querySelector<HTMLButtonElement>('app-error-state button')!.click();
      expect(host.retries).toBe(1);

      host.failed.set(false);
      host.rows.set([]);
      await fixture.whenStable();
      expect(element.querySelector('app-empty-state')).not.toBeNull();
      expect(element.querySelector('ul')).toBeNull();
    });
  });
});
