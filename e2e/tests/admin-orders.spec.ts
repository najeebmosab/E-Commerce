import { expect } from '@playwright/test';
import { adminToken, signInAsAdmin } from './catalog';
import { placeOrder, shopper, simulate } from './orders';
import { onSale } from './shop';
import { test } from './support';

test('an administrator moves an order along and cannot skip a step', async ({ page, request }) => {
  const product = await onSale(request, { price: 100, stock: 5 });
  const account = await shopper(request, product, 1);
  const number = await placeOrder(request, account.token, 'CashOnDelivery');

  await signInAsAdmin(page, '/admin/orders');
  await page.getByRole('searchbox').fill(number);
  await page.getByRole('searchbox').press('Enter');
  await page.getByTestId('admin-order-link').filter({ hasText: number }).click();

  await expect(page.getByTestId('order-number')).toHaveText(number);
  await expect(page.locator('[data-move=Delivered]')).toHaveCount(0);
  await page.locator('[data-move=Processing]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start processing' }).click();
  await expect(page.locator('app-order-status').first()).toContainText('Processing');
  await page.locator('[data-move=Shipped]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Mark shipped' }).click();
  await expect(page.locator('app-order-status').first()).toContainText('Shipped');
  await expect(page.getByTestId('admin-cancel')).toHaveCount(0);
  await page.locator('[data-move=Delivered]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Mark delivered' }).click();
  // A cash order is paid when it is delivered.
  await expect(page.locator('app-order-status').first()).toContainText('Delivered');
  await expect(page.locator('app-order-status').first()).toContainText('Paid');
  await expect(page.locator('[data-move]')).toHaveCount(0);
});

test('a second charge is flagged, and the administrator records the simulated refund once', async ({
  page,
  request,
}) => {
  const product = await onSale(request, { price: 100, stock: 5 });
  const account = await shopper(request, product, 1);
  const number = await placeOrder(request, account.token, 'Electronic');
  await simulate(request, account.token, number, 'duplicate_charge');

  await signInAsAdmin(page, `/admin/orders/${number}`);
  await expect(page.locator('app-order-status').first()).toContainText('Paid');
  await expect(page.getByTestId('record-refund')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('record-refund').click();
  await page.getByRole('dialog').getByRole('textbox').fill('Charged twice in the demo');
  await page.getByRole('dialog').getByRole('button', { name: 'Record refund' }).click();
  await expect(page.getByTestId('admin-attempt').filter({ hasText: 'Refunded' })).toHaveCount(1);
  await expect(page.getByTestId('record-refund')).toHaveCount(0);

  await page.goto('/admin/orders');
  await page.getByRole('searchbox').fill(number);
  await page.getByRole('searchbox').press('Enter');
  await expect(page.getByTestId('admin-order-link').filter({ hasText: number })).toBeVisible();
  void (await adminToken(request));
});

test('administration cancels a paid order and it is flagged for refund', async ({ page, request }) => {
  const product = await onSale(request, { price: 100, stock: 5 });
  const account = await shopper(request, product, 1);
  const number = await placeOrder(request, account.token, 'Electronic');
  await simulate(request, account.token, number, 'success');

  await signInAsAdmin(page, `/admin/orders/${number}`);
  await expect(page.locator('app-order-status').first()).toContainText('Paid', { timeout: 30_000 });
  await page.getByTestId('admin-cancel').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.locator('app-order-status').first()).toContainText('Cancelled');
  await expect(page.locator('app-order-status').first()).toContainText('Refund required');
});

test('administration edits and deactivates a coupon', async ({ page }) => {
  await signInAsAdmin(page, '/admin/coupons');
  const code = `ED${Date.now().toString(36)}`.toUpperCase();
  await page.getByTestId('add-coupon').click();
  await page.locator('#coupon-code').fill(code);
  await page.locator('#coupon-type').selectOption('Fixed');
  await page.locator('#coupon-value').fill('15');
  await page.locator('#coupon-min').fill('50');
  await page.locator('#coupon-limit').fill('3');
  await page.locator('#coupon-start').fill('2020-01-01');
  await page.locator('#coupon-end').fill('2099-12-31');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();

  const row = page.getByRole('row').filter({ hasText: code });
  await expect(row).toContainText('Active');
  await expect(row).toContainText('0 of 3 used');
  await row.locator('[data-action=toggle]').click();
  await expect(row).toContainText('Inactive');
  await row.locator('[data-action=edit]').click();
  await page.locator('#coupon-limit').fill('5');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(row).toContainText('0 of 5 used');
});
