import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { testProviders } from '../../../../testing/providers';
import { InventoryPageView } from './inventory.page';

const row = (variantId: number, quantity: number, options: string | null = null) => ({
  variantId,
  productName: `Lamp ${variantId}`,
  options,
  sku: `SKU-${variantId}`,
  quantity,
  isLowStock: quantity <= 5,
  isActive: variantId !== 2,
  imageUrl: null,
});
const page = (items: ReturnType<typeof row>[], totalItems = items.length) => ({
  items,
  page: 1,
  pageSize: 20,
  totalItems,
  totalPages: Math.ceil(totalItems / 20),
  lowStockThreshold: 5,
  counts: { all: totalItems, low: 2, out: 1 },
});

describe('inventory page', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    const fixture = TestBed.createComponent(InventoryPageView);
    TestBed.tick();
    const element = fixture.nativeElement as HTMLElement;
    const request = () =>
      TestBed.inject(HttpTestingController).expectOne((r) => r.url === '/api/v1/admin/inventory');
    const answer = async (body: unknown) => {
      request().flush(body as object);
      await fixture.whenStable();
    };
    return { fixture, element, request, answer };
  }

  it('lists each variant with its stock level against the threshold', async () => {
    const { element, answer } = await render();
    expect(element.querySelector('app-skeleton')).not.toBeNull();

    await answer(page([row(1, 6, 'Rust'), row(2, 5), row(3, 0)]));

    const levels = [...element.querySelectorAll('app-stock-indicator')].map((i) =>
      i.getAttribute('data-level'),
    );
    expect(levels).toEqual(['in', 'low', 'out']);
    expect(element.textContent).toContain('Rust');
    expect(element.textContent).toContain('admin.variants.inactive');
    expect(
      [...element.querySelectorAll('app-filter-chips small')].map((s) => s.textContent),
    ).toEqual(['3', '2', '1']);
  });

  it('asks again from the first page when the filter or the search changes', async () => {
    const { fixture, element, request, answer } = await render();
    await answer(page([row(1, 6)], 45));
    element.querySelector<HTMLButtonElement>('[data-page=next]')!.click();
    TestBed.tick();
    expect(request().request.params.get('page')).toBe('2');

    element.querySelectorAll<HTMLButtonElement>('app-filter-chips button')[1].click();
    TestBed.tick();
    const filtered = request();
    expect([filtered.request.params.get('filter'), filtered.request.params.get('page')]).toEqual([
      'low',
      '1',
    ]);
    filtered.flush(page([]));
    await fixture.whenStable();
    expect(element.textContent).toContain('admin.inventory.nothingLow');

    const input = element.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = ' lamp ';
    input.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    TestBed.tick();
    const searched = request();
    expect(searched.request.params.get('q')).toBe('lamp');
    searched.flush(page([]));
    await fixture.whenStable();
    expect(element.textContent).toContain('admin.noMatch');
  });

  it('offers to try again after a failure', async () => {
    const { fixture, element, request, answer } = await render();
    request().flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('app-error-state button')!.click();
    TestBed.tick();
    await answer(page([row(1, 6)]));

    expect(element.querySelectorAll('[data-action=adjust]')).toHaveLength(1);
  });
});
