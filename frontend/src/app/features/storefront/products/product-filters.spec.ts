import { TestBed } from '@angular/core/testing';
import { emptyCatalog } from '../../../../testing/catalog';
import { testProviders } from '../../../../testing/providers';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { NO_FILTERS, ProductFilters, toQuery } from './product-filters';

describe('filters from the address', () => {
  it('ignores what is not a price', () => {
    const query = toQuery({ ...NO_FILTERS, minPrice: 'abc', maxPrice: '-5' });

    expect(query.minPrice).toBeUndefined();
    expect(query.maxPrice).toBeUndefined();
  });

  it('drops a highest price below the lowest, which the server would refuse', () => {
    expect(toQuery({ ...NO_FILTERS, minPrice: '50', maxPrice: '10' })).toMatchObject({
      minPrice: 50,
      maxPrice: undefined,
    });
    expect(toQuery({ ...NO_FILTERS, minPrice: '10', maxPrice: '10' }).maxPrice).toBe(10);
  });
});

describe('brand filter', () => {
  const brands = Array.from({ length: 15 }, (_, i) => ({ id: i + 1, name: `Brand ${i + 1}` }));

  async function render(brandIds: number[] = []) {
    TestBed.configureTestingModule({
      providers: [...testProviders, { provide: CatalogApi, useValue: emptyCatalog }],
    });
    const fixture = TestBed.createComponent(ProductFilters);
    fixture.componentRef.setInput('value', { ...NO_FILTERS, brandIds });
    fixture.componentRef.setInput('categories', []);
    fixture.componentRef.setInput('brands', brands);
    await fixture.whenStable();
    const form = fixture.nativeElement as HTMLElement;
    const listed = () => form.querySelectorAll('fieldset app-checkbox').length;
    const more = () => form.querySelector<HTMLButtonElement>('[data-testid=more-brands]')!;
    return { fixture, form, listed, more };
  }

  it('lists a few brands and the chosen ones until the rest are asked for', async () => {
    const { fixture, listed, more } = await render([12]);

    expect(listed()).toBe(7);
    expect(more().getAttribute('aria-expanded')).toBe('false');

    more().click();
    await fixture.whenStable();
    expect(listed()).toBe(15);
    expect(more().getAttribute('aria-expanded')).toBe('true');
  });

  it('puts price and availability before the brands', async () => {
    const { form } = await render();

    const fields = [...form.querySelectorAll('input, select')].map((field) => field.id);
    const first = fields.findIndex((id) => id.startsWith('filter-brand-'));
    for (const id of ['filter-min', 'filter-max', 'filter-stock']) {
      expect(fields.indexOf(id)).toBeGreaterThanOrEqual(0);
      expect(fields.indexOf(id)).toBeLessThan(first);
    }
  });
});
