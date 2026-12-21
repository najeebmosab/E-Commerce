// The curated picture set for the README, taken from the running application with invented data.
// Run by itself: SHOTS=1 npx playwright test screenshots-portfolio
// Every product, customer and order below is made up for the run; the administrator is the throw-away
// account of the end-to-end run. No real person, credential or session value appears in a picture.
import { APIRequestContext, Page, expect } from '@playwright/test';
import { API, Published, adminToken, png, post, signInAsAdmin, unique } from './catalog';
import { bearer, placeOrder, shopper, signInTo, simulate } from './orders';
import { preset, test } from './support';

const ROOT = '../docs/screenshots/portfolio';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

test.skip(!process.env.SHOTS, 'Only when pictures are wanted.');

interface Item {
  en: string;
  ar: string;
  he: string;
  price: number;
  color: [number, number, number];
}

const ITEMS: Item[] = [
  { en: 'Desk lamp in brushed brass', ar: 'مصباح مكتب من النحاس المصقول', he: 'מנורת שולחן מפליז מוברש', price: 120, color: [176, 141, 87] },
  { en: 'Ceramic teapot', ar: 'إبريق شاي من السيراميك', he: 'קנקן תה מקרמיקה', price: 45, color: [94, 129, 120] },
  { en: 'Stoneware mug', ar: 'كوب من الحجر الخزفي', he: 'ספל מאבן חרס', price: 30, color: [139, 115, 98] },
  { en: 'Linen cushion cover', ar: 'غطاء وسادة من الكتان', he: 'ציפית כרית מפשתן', price: 38, color: [199, 187, 166] },
  { en: 'Oak serving tray', ar: 'صينية تقديم من خشب البلوط', he: 'מגש הגשה מאלון', price: 64, color: [158, 122, 82] },
  { en: 'Glass storage jar', ar: 'برطمان تخزين زجاجي', he: 'צנצנת אחסון מזכוכית', price: 22, color: [140, 170, 176] },
];

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page.locator('app-skeleton')).toHaveCount(0);
  await expect(page.locator('app-toast-outlet .toast')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

// The catalog is made once per run, so that every picture shows the same six products and none appears twice.
let catalog: Promise<Published[]> | undefined;
const stock = (request: APIRequestContext): Promise<Published[]> => (catalog ??= makeCatalog(request));

async function makeCatalog(request: APIRequestContext): Promise<Published[]> {
  const token = await adminToken(request);
  const category = await post(request, token, 'admin/categories', {
    name: { en: unique('Home'), ar: unique('المنزل'), he: unique('בית') },
  });
  const made: Published[] = [];
  for (const item of ITEMS) {
    const product = await post<{ id: number; slug: string; rowVersion: string }>(request, token, 'admin/products', {
      name: { en: item.en, ar: item.ar, he: item.he },
      categoryId: category.id,
    });
    await post(request, token, `admin/products/${product.id}/variants`, {
      sku: unique('SKU').replace(/\s/g, '-'),
      price: item.price,
      optionValueIds: [],
      initialStock: 25,
    });
    const picture = await request.post(`${API}/admin/products/${product.id}/images`, {
      headers: bearer(token),
      multipart: {
        altEn: `${item.en} on a table`,
        file: { name: 'photo.png', mimeType: 'image/png', buffer: png(600, 600, item.color) },
      },
      ignoreHTTPSErrors: true,
    });
    expect(picture.status()).toBe(201);
    await post(request, token, `admin/products/${product.id}/status`, {
      status: 'Published',
      rowVersion: product.rowVersion,
    });
    made.push({ id: product.id, slug: product.slug, name: item.en });
  }
  return made;
}

test('storefront, desktop and phone, three languages', async ({ page, request }) => {
  test.setTimeout(300_000);
  const products = await stock(request);
  const lamp = products[0];
  const account = await shopper(request, lamp, 2);

  await preset(page, 'en', 'light');
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'home-en-light-desktop');

  await page.goto('/products');
  await expect(page.locator('app-product-card').first()).toBeVisible();
  await shoot(page, 'catalog-en-light-desktop');

  await page.goto(`/products/${lamp.slug}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'product-en-light-desktop');

  await signInTo(page, account.email, '/cart');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'cart-en-light-desktop');

  await page.goto('/checkout');
  await expect(page.getByTestId('place-order')).toBeEnabled();
  await shoot(page, 'checkout-en-light-desktop');

  // Phone, English, dark.
  await preset(page, 'en', 'dark');
  await page.setViewportSize(PHONE);
  await page.goto('/products');
  await expect(page.locator('app-product-card').first()).toBeVisible();
  await shoot(page, 'catalog-en-dark-phone');
  await page.goto('/checkout');
  await expect(page.getByTestId('place-order')).toBeEnabled();
  await shoot(page, 'checkout-en-dark-phone');
});

test('right-to-left storefront', async ({ page, request }) => {
  test.setTimeout(300_000);
  const products = await stock(request);

  await preset(page, 'ar', 'light');
  await page.setViewportSize(DESKTOP);
  await page.goto('/products');
  await expect(page.locator('app-product-card').first()).toBeVisible();
  await shoot(page, 'catalog-ar-light-desktop');

  await page.setViewportSize(PHONE);
  await page.goto(`/products/${products[1].slug}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'product-ar-light-phone');
});

test('right-to-left Hebrew storefront', async ({ browser, request }) => {
  test.setTimeout(300_000);
  const products = await stock(request);
  const context = await browser.newContext({ viewport: DESKTOP });
  const page = await context.newPage();
  await preset(page, 'he', 'dark');
  await page.goto('/products');
  await expect(page.locator('app-product-card').first()).toBeVisible();
  await shoot(page, 'catalog-he-dark-desktop');
  await page.goto(`/products/${products[2].slug}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  await context.close();
});

test('administration', async ({ page, request }) => {
  test.setTimeout(300_000);
  const products = await stock(request);
  // A few finished orders, so that the dashboard and the lists have something to show.
  for (let i = 0; i < 3; i++) {
    const account = await shopper(request, products[i], 1 + i);
    const number = await placeOrder(request, account.token, i === 1 ? 'CashOnDelivery' : 'Electronic');
    if (i !== 1) {
      await simulate(request, account.token, number, 'success');
    }
  }

  await preset(page, 'en', 'light');
  await page.setViewportSize(DESKTOP);
  await signInAsAdmin(page, '/admin');
  await expect(page.getByTestId('kpi-net')).toBeVisible();
  await shoot(page, 'admin-dashboard-en-light-desktop');

  await page.goto('/admin/products');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'admin-products-en-light-desktop');

  await page.goto('/admin/orders');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'admin-orders-en-light-desktop');

  await page.goto('/admin/inventory');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'admin-inventory-en-light-desktop');

  await page.setViewportSize(PHONE);
  await page.goto('/admin');
  await expect(page.getByTestId('kpi-net')).toBeVisible();
  await shoot(page, 'admin-dashboard-en-light-phone');

  await preset(page, 'ar', 'dark');
  await page.setViewportSize(DESKTOP);
  await page.goto('/admin/orders');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'admin-orders-ar-dark-desktop');
});
