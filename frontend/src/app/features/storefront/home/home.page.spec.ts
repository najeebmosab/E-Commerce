import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { emptyCatalog, productPage } from '../../../../testing/catalog';
import { testProviders } from '../../../../testing/providers';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { HomePage } from './home.page';

const lamp = {
  id: 7,
  slug: 'dome-lamp',
  name: 'Dome lamp',
  brandName: null,
  priceFrom: 389,
  hasPriceRange: true,
  inStock: false,
  defaultVariantId: null,
  image: null,
};
const category = (id: number, slug: string, productCount: number) => ({
  id,
  slug,
  name: slug,
  productCount,
  imageUrl: null,
  children: [],
});

describe('home page', () => {
  async function render(catalog: Partial<CatalogApi> = {}) {
    TestBed.configureTestingModule({
      providers: [
        ...testProviders,
        provideRouter([]),
        { provide: CatalogApi, useValue: { ...emptyCatalog, ...catalog } },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const links = () => [...page.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    return { fixture, page, links };
  }

  it('says so when the store has nothing yet', async () => {
    const { page, links } = await render();

    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('app-empty-state')).not.toBeNull();
    expect(links()).toEqual(['/products']);
  });

  it('shows the newest products and the categories that have any', async () => {
    const { page, links } = await render({
      categories: () => of([category(1, 'lighting', 1), category(2, 'empty', 0)]),
      products: () => of(productPage(lamp)),
    });

    expect(links()).toContain('/products/dome-lamp');
    expect(links()).toContain('/products?category=lighting');
    expect(links()).not.toContain('/products?category=empty');
    expect(page.querySelector('app-product-card')!.textContent).toContain('common.ui.stock.out');
  });

  it('takes a search to the product list', async () => {
    const { page } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const box = page.querySelector<HTMLInputElement>('input[type=search]')!;

    box.value = ' lamp ';
    box.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit'));

    expect(navigate).toHaveBeenCalledWith(['/products'], { queryParams: { q: 'lamp' } });
  });
});
