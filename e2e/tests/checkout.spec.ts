import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MAIL_FOLDER } from '../playwright.config';
import { expect } from '@playwright/test';
import { API, adminToken, signInAsAdmin, unique } from './catalog';
import { bearer, shopper, signInTo, stockOf } from './orders';
import { addToCart, onSale } from './shop';
import { test } from './support';
import { signIn } from './accounts';

test('a guest is taken to sign in, and comes back to the checkout', async ({ page, request }) => {
  const product = await onSale(request, { price: 80, stock: 4 });
  const account = await shopper(request, product, 1);

  await addToCart(page, product, 1);
  await page.goto('/cart');
  await page.getByTestId('checkout').click();
  await expect(page).toHaveURL(/\/sign-in\?returnUrl=%2Fcheckout/);
  await signIn(page, account.email);
  await expect(page).toHaveURL('/checkout');
  await expect(page.getByTestId('place-order')).toBeEnabled();
});

test('an administrator does not buy', async ({ page, allow }) => {
  await signInAsAdmin(page, '/admin');
  await page.goto('/checkout');
  await expect(page).toHaveURL('/unauthorized');
  allow(403, '/api/v1/');
});

test('a customer pays on delivery, sees the order, the invoice, and may cancel it', async ({
  page,
  request,
}) => {
  const product = await onSale(request, { price: 100, stock: 5 });
  const token = await adminToken(request);
  const account = await shopper(request, product, 3);

  await signInTo(page, account.email, '/checkout');
  await expect(page.getByTestId('subtotal')).toHaveText('₪300.00');
  await expect(page.getByTestId('delivery')).toHaveText('Free');
  await expect(page.getByTestId('total')).toHaveText('₪300.00');
  await expect(page.getByTestId('tax')).toContainText('₪45.76');
  await page.getByTestId('place-order').click();

  await expect(page).toHaveURL(/\/orders\/ORD-/);
  await expect(page.getByTestId('order-placed')).toBeVisible();
  await expect(page.getByText('Confirmed').first()).toBeVisible();
  await expect(page.getByTestId('order-line')).toContainText(product.name);
  expect(await stockOf(request, token, product)).toBe(2);

  await page.getByTestId('view-invoice').click();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  await expect(page.getByTestId('invoice')).toContainText(product.name);
  await page.goBack();

  await page.getByTestId('cancel-order').click();
  await page.getByRole('dialog').locator('[data-choice=confirm]').click();
  await expect(page.getByTestId('cancel-order')).toHaveCount(0);
  await expect(page.locator('app-order-status')).toContainText('Cancelled');
  expect(await stockOf(request, token, product)).toBe(5);

  await page.goto('/orders');
  await expect(page.getByTestId('order-row')).toHaveCount(1);
});

test('electronic payment: a failure, a new attempt, then success', async ({ page, request }) => {
  const product = await onSale(request, { price: 50, stock: 5 });
  const account = await shopper(request, product, 1);

  await signInTo(page, account.email, '/checkout');
  await page.locator('#payment-method-Electronic').check({ force: true });
  await expect(page.getByTestId('sandbox-note')).toBeVisible();
  await page.getByTestId('place-order').click();

  await expect(page).toHaveURL(/\/pay\/ORD-/);
  await expect(page.getByTestId('sandbox-banner')).toBeVisible();
  await page.locator('[data-scenario=failure]').click();
  await expect(page.getByTestId('try-again')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('try-again').click();
  await page.locator('[data-scenario=delayed_success]').click();
  await expect(page.getByTestId('pay-waiting')).toBeVisible();
  await expect(page.getByTestId('paid-view-order')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('paid-view-order').click();
  await expect(page.getByText('Paid').first()).toBeVisible();
  await expect(page.getByTestId('payment-attempt')).toHaveCount(2);
});

test('an interrupted payment leaves the order waiting and payable again', async ({ page, request }) => {
  const product = await onSale(request, { price: 50, stock: 5 });
  const account = await shopper(request, product, 1);

  await signInTo(page, account.email, '/checkout');
  await page.locator('#payment-method-Electronic').check({ force: true });
  await page.getByTestId('place-order').click();
  await expect(page).toHaveURL(/\/pay\/ORD-/);
  await page.getByTestId('leave-payment').click();

  await expect(page).toHaveURL(/\/orders\/ORD-/);
  await expect(page.getByText('Awaiting payment').first()).toBeVisible();
  await page.getByTestId('pay-now').click();
  await page.locator('[data-scenario=success]').click();
  await expect(page.getByTestId('paid-view-order')).toBeVisible({ timeout: 30_000 });
});

test('a coupon made in administration is applied at checkout, and shown in usage', async ({
  page,
  request,
  browser,
}) => {
  const product = await onSale(request, { price: 100, stock: 5 });
  const code = unique('SAVE').replace(/\s/g, '').toUpperCase();
  const account = await shopper(request, product, 1);

  await signInAsAdmin(page, '/admin/coupons');
  await page.getByTestId('add-coupon').click();
  await page.locator('#coupon-code').fill(code);
  await page.locator('#coupon-value').fill('10');
  await page.locator('#coupon-start').fill('2020-01-01');
  await page.locator('#coupon-end').fill('2099-12-31');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(code)).toBeVisible();

  const shopping = await (await browser.newContext()).newPage();
  await signInTo(shopping, account.email, '/checkout');
  await shopping.getByTestId('coupon-input').fill(code);
  await shopping.getByTestId('coupon-apply').click();
  await expect(shopping.getByTestId('coupon-applied')).toContainText(code);
  await expect(shopping.getByTestId('discount')).toContainText('₪10.00');
  await shopping.getByTestId('place-order').click();
  await expect(shopping).toHaveURL(/\/orders\/ORD-/);

  const admin = await adminToken(request);
  const list = await request.get(`${API}/admin/coupons?pageSize=100`, { headers: bearer(admin), ignoreHTTPSErrors: true });
  const coupon = ((await list.json()) as { items: { code: string; redeemedCount: number }[] }).items.find(
    (item) => item.code === code,
  );
  expect(coupon?.redeemedCount).toBe(1);
});

test('placing an order writes a local .eml message with no payment data', async ({ page, request }) => {
  const product = await onSale(request, { price: 100, stock: 5 });
  const account = await shopper(request, product, 1);

  await signInTo(page, account.email, '/checkout');
  await page.getByTestId('place-order').click();
  await expect(page).toHaveURL(/\/orders\/ORD-/);
  const number = (await page.getByTestId('order-number').textContent())!.trim();

  let message = '';
  await expect
    .poll(
      () => {
        for (const file of existsSync(MAIL_FOLDER) ? readdirSync(MAIL_FOLDER).filter((n) => n.endsWith('.eml')) : []) {
          const text = readFileSync(join(MAIL_FOLDER, file), 'utf8');
          if (text.includes(`To: ${account.email}\r\n`)) {
            message = text;
          }
        }
        return message;
      },
      { timeout: 60_000 },
    )
    .not.toBe('');
  expect(message).toContain(`/orders/${number}`);
  expect(message).toContain(product.name);
  expect(message).not.toMatch(/signature|secret|token|sessionReference/i);
});
