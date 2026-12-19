// Pictures for the README, taken from the running application with invented data.
// Run by itself: SHOTS=1 npx playwright test screenshots-readme
import { Page, expect } from '@playwright/test';
import { signInAsAdmin } from './catalog';
import { placeOrder, shopper, signInTo, simulate } from './orders';
import { onSale } from './shop';
import { preset, test } from './support';

const ROOT = '../docs/screenshots';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

test.skip(!process.env.SHOTS, 'Only when pictures are wanted.');

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page.locator('app-skeleton')).toHaveCount(0);
  await expect(page.locator('app-toast-outlet .toast')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

test('storefront and checkout', async ({ page, request }) => {
  test.setTimeout(240_000);
  const lamp = await onSale(request, { price: 120, stock: 20, name: 'Desk lamp in brushed brass' });
  await onSale(request, { price: 45, stock: 20, name: 'Ceramic teapot' });
  await onSale(request, { price: 30, stock: 20, name: 'Stoneware mug' });
  const account = await shopper(request, lamp, 1);

  await preset(page, 'en', 'light');
  await page.setViewportSize(DESKTOP);
  await page.goto('/products');
  await expect(page.getByTestId('product-card').first()).toBeVisible();
  await shoot(page, 'storefront-products-en-light');

  await signInTo(page, account.email, '/checkout');
  await expect(page.getByTestId('place-order')).toBeEnabled();
  await shoot(page, 'checkout-en-light');

  await preset(page, 'ar', 'dark');
  await page.setViewportSize(PHONE);
  await page.goto(`/products/${lamp.slug}`);
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'product-ar-dark-phone');
});

test('administration', async ({ page, request }) => {
  test.setTimeout(240_000);
  const product = await onSale(request, { price: 120, stock: 3, name: 'Desk lamp in brushed brass' });
  const account = await shopper(request, product, 2);
  const number = await placeOrder(request, account.token, 'Electronic');
  await simulate(request, account.token, number, 'success');

  await preset(page, 'en', 'light');
  await page.setViewportSize(DESKTOP);
  await signInAsAdmin(page, '/admin');
  await expect(page.getByTestId('kpi-net')).toBeVisible();
  await shoot(page, 'admin-dashboard-en-light');

  await preset(page, 'he', 'dark');
  await page.goto('/admin/orders');
  await expect(page.locator('main h1').first()).toBeVisible();
  await shoot(page, 'admin-orders-he-dark');
});
