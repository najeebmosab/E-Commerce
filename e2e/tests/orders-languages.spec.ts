import { Page, expect } from '@playwright/test';
import { violations, signInAsAdmin } from './catalog';
import { fillCart, placeOrder, shopper, signInTo, simulate } from './orders';
import { onSale } from './shop';
import { LANGUAGES, THEMES, expectStylesheet, overflowing, preset, test } from './support';

const WIDTHS = [320, 390, 768, 1440];

async function fits(page: Page, what: string): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => overflowing(page), `${what} at ${width}`).toEqual([]);
  }
}

async function checked(page: Page, what: string, dir: 'ltr' | 'rtl'): Promise<void> {
  await expectStylesheet(page, dir);
  await fits(page, what);
  expect(await violations(page), what).toEqual([]);
}

for (const { code, dir } of LANGUAGES) {
  for (const theme of THEMES) {
    test(`checkout, payment, orders and invoice fit and pass the checks in ${code}, ${theme}`, async ({
      page,
      request,
      allow,
    }) => {
      allow(422, '/api/v1/checkout/quote');
      const product = await onSale(request, { price: 120, stock: 20, name: 'Lantern with a rather long name that has to wrap' });
      const account = await shopper(request, product, 2);
      await preset(page, code, theme);

      await signInTo(page, account.email, '/checkout');
      await expect(page.getByTestId('place-order')).toBeEnabled();
      await page.getByTestId('coupon-input').fill('NOSUCHCODE');
      await page.getByTestId('coupon-apply').click();
      await expect(page.getByTestId('coupon-problem')).toBeVisible();
      await page.locator('#payment-method-Electronic').check({ force: true });
      await expect(page.getByTestId('sandbox-note')).toBeVisible();
      await checked(page, 'checkout', dir);

      await page.getByTestId('place-order').click();
      await expect(page).toHaveURL(/\/pay\/ORD-/);
      await expect(page.locator('[data-scenario]')).toHaveCount(6);
      await checked(page, 'payment', dir);

      await page.getByTestId('leave-payment').click();
      await expect(page).toHaveURL(/\/orders\/ORD-/);
      await expect(page.getByTestId('pay-now')).toBeVisible();
      await checked(page, 'order awaiting payment', dir);

      await fillCart(request, account.token, product, 1);
      const number = await placeOrder(request, account.token, 'CashOnDelivery');
      await page.goto('/orders');
      await expect(page.getByTestId('order-row')).toHaveCount(2);
      await checked(page, 'orders', dir);
      await page.goto(`/orders/${number}`);
      await expect(page.getByTestId('cancel-order')).toBeVisible();
      await checked(page, 'order', dir);
      await page.getByTestId('cancel-order').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await checked(page, 'cancel dialog', dir);
      await page.getByRole('dialog').locator('[data-choice=cancel]').click();
      await page.goto(`/orders/${number}/invoice`);
      await expect(page.getByTestId('invoice')).toBeVisible();
      await checked(page, 'invoice', dir);
    });

    test(`administration orders and coupons fit and pass the checks in ${code}, ${theme}`, async ({
      page,
      request,
    }) => {
      const product = await onSale(request, { price: 120, stock: 20 });
      const account = await shopper(request, product, 1);
      const number = await placeOrder(request, account.token, 'Electronic');
      await simulate(request, account.token, number, 'duplicate_charge');
      await preset(page, code, theme);

      await signInAsAdmin(page, '/admin/orders');
      await expect(page.getByTestId('admin-order-link').first()).toBeVisible();
      await checked(page, 'admin orders', dir);

      await page.goto(`/admin/orders/${number}`);
      await expect(page.getByTestId('record-refund')).toBeVisible({ timeout: 30_000 });
      await checked(page, 'admin order', dir);
      await page.getByTestId('record-refund').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await checked(page, 'refund dialog', dir);
      await page.getByRole('dialog').getByRole('button').first().click();

      await page.goto('/admin/coupons');
      await expect(page.getByTestId('add-coupon')).toBeVisible();
      await checked(page, 'admin coupons', dir);
      await page.getByTestId('add-coupon').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await checked(page, 'coupon dialog', dir);
    });
  }
}
