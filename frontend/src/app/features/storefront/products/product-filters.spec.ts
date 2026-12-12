import { NO_FILTERS, toQuery } from './product-filters';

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
