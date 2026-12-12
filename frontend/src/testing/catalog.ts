import { of } from 'rxjs';
import { CatalogApi } from '../app/core/catalog/catalog.api';
import { ProductPage, ProductSummary, StoreInfo } from '../app/core/catalog/catalog.models';

export const STORE: StoreInfo = {
  name: 'Tessel',
  contactEmail: 'hello@tessel.example',
  contactPhone: '+972 4 555 0142',
  address: '12 HaNamal Street, Haifa',
  deliveryFee: 30,
  freeDeliveryThreshold: 300,
  taxRate: 18,
};

export function productPage(...items: ProductSummary[]): ProductPage {
  return { items, page: 1, pageSize: 24, totalItems: items.length, totalPages: 1 };
}

/**
 * An empty catalog that answers at once, so that tests of other things do not wait for requests they
 * say nothing about.
 */
export const emptyCatalog: Partial<CatalogApi> = {
  categories: () => of([]),
  brands: () => of([]),
  products: () => of(productPage()),
  store: () => of(STORE),
};
