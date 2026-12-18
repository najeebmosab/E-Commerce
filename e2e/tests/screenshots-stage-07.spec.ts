// Pictures of checkout, payment, orders and the administration screens for the Stage 07 review.
// Run by itself: SHOTS=1 npx playwright test screenshots-stage-07
import { Page, expect } from '@playwright/test';
import { signInAsAdmin } from './catalog';
import { fillCart, placeOrder, shopper, signInTo, simulate } from './orders';
import { onSale } from './shop';
import { preset, test } from './support';

const ROOT = '../docs/reports/stage-07/screenshots';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

test.skip(!process.env.SHOTS, 'Only when pictures are wanted.');

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page.locator('app-skeleton')).toHaveCount(0);
  await expect(page.locator('app-toast-outlet .toast')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

for (const [code, theme, size, tag] of [
    ['en', 'light', DESKTOP, 'en-light-desktop'],
    ['ar', 'dark', PHONE, 'ar-dark-phone'],
    ['he', 'light', PHONE, 'he-light-phone'],
  ] as const) {
  test(`customer screens ${tag}`, async ({ page, request }) => {
    const product = await onSale(request, { price: 120, stock: 20 });
    const account = await shopper(request, product, 1);
    const cod = await placeOrder(request, account.token, 'CashOnDelivery');
    await fillCart(request, account.token, product, 2);
    await preset(page, code, theme);
    await page.setViewportSize(size);
    {
      await signInTo(page, account.email, '/checkout');
      await expect(page.getByTestId('place-order')).toBeEnabled();
      await shoot(page, `checkout-${tag}`);
      await page.locator('#payment-method-Electronic').check({ force: true });
      await page.getByTestId('place-order').click();
      await expect(page).toHaveURL(/\/pay\/ORD-/);
      await expect(page.locator('[data-scenario]')).toHaveCount(6);
      await shoot(page, `payment-simulator-${tag}`);
    }
    await page.goto(`/orders/${cod}`);
    await expect(page.getByTestId('cancel-order')).toBeVisible();
    await shoot(page, `order-${tag}`);
    await page.goto(`/orders/${cod}/invoice`);
    await expect(page.getByTestId('invoice')).toBeVisible();
    await shoot(page, `invoice-${tag}`);
  });
}

test('administration screens', async ({ page, request }) => {
  const product = await onSale(request, { price: 120, stock: 20 });
  const account = await shopper(request, product, 1);
  const number = await placeOrder(request, account.token, 'Electronic');
  await simulate(request, account.token, number, 'duplicate_charge');

  await preset(page, 'en', 'light');
  await page.setViewportSize(DESKTOP);
  await signInAsAdmin(page, '/admin/orders');
  await expect(page.getByTestId('admin-order-link').first()).toBeVisible();
  await shoot(page, 'admin-orders-desktop');
  await page.goto(`/admin/orders/${number}`);
  await expect(page.getByTestId('record-refund')).toBeVisible({ timeout: 30_000 });
  await shoot(page, 'admin-order-refund-required-desktop');
  await page.goto('/admin/coupons');
  await expect(page.getByTestId('add-coupon')).toBeVisible();
  await shoot(page, 'admin-coupons-desktop');
  await page.getByTestId('add-coupon').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await shoot(page, 'admin-coupon-dialog-desktop');

  await page.setViewportSize(PHONE);
  await page.goto('/admin/orders');
  await expect(page.getByTestId('admin-order-link').first()).toBeVisible();
  await shoot(page, 'admin-orders-phone');
});
