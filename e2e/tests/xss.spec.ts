// SEC-19: text written by users or administrators is shown as text everywhere, and never runs.
import { expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { MAIL_FOLDER } from '../playwright.config';
import { PASSWORD, newEmail, signIn } from './accounts';
import { API, adminToken, post, publish, unique, signInAsAdmin } from './catalog';
import { bearer, fillCart } from './orders';
import { test } from './support';

const IMG = '<img src=x onerror="window.__xss=1">';
const SCRIPT = '<script>window.__xss=2</script>';
const SVG = '"><svg onload="window.__xss=3">';

test('markup in names, addresses and notes is shown as text and never runs', async ({ page, request }) => {
  test.setTimeout(180_000);
  const token = await adminToken(request);
  const category = await post(request, token, 'admin/categories', { name: { en: `${unique('Xss')} ${SCRIPT}` } });
  const name = `${unique('Lamp')} ${IMG}`;
  const product = await publish(request, token, { name, categoryId: category.id, price: 80, stock: 5 });

  // A customer whose name and address are markup.
  const email = newEmail();
  const registered = await request.post(`${API}/auth/register`, {
    data: { fullName: `Eve ${SCRIPT}`, email, password: PASSWORD },
    headers: { 'X-CSRF': '1' },
    ignoreHTTPSErrors: true,
  });
  expect(registered.status()).toBe(201);
  const customerToken = ((await registered.json()) as { accessToken: string }).accessToken;
  const address = await request.post(`${API}/me/addresses`, {
    data: { label: 'Home', recipientName: `Eve ${IMG}`, phone: '0501234567', city: `Haifa ${SVG}`, street: `Herzl ${SCRIPT}`, building: '12', isDefault: true },
    headers: bearer(customerToken),
    ignoreHTTPSErrors: true,
  });
  expect(address.status()).toBe(201);
  await fillCart(request, customerToken, product, 1);

  const executed = () => page.evaluate(() => (window as unknown as { __xss?: number }).__xss);
  const noInjectedElements = async () => {
    expect(await page.locator('img[src="x"], svg[onload], main script, [onerror]').count()).toBe(0);
    expect(await executed()).toBeUndefined();
  };

  // Storefront: list, product page, then the signed-in pages.
  await page.goto(`/products?q=${encodeURIComponent(unique('Lamp').slice(0, 4))}`);
  await page.goto(`/products/${product.slug}`);
  await expect(page.locator('main h1').first()).toContainText('<img src=x onerror=');
  await noInjectedElements();

  await page.goto('/sign-in?returnUrl=%2Fcart');
  await signIn(page, email);
  await expect(page).toHaveURL('/cart');
  await expect(page.getByTestId('cart-line').first()).toContainText('<img src=x');
  await noInjectedElements();

  await page.goto('/checkout');
  await expect(page.getByTestId('place-order')).toBeEnabled();
  await expect(page.locator('main')).toContainText('<script>window.__xss=2</script>');
  await noInjectedElements();
  await page.getByTestId('place-order').click();
  await expect(page).toHaveURL(/\/orders\/ORD-/);
  const number = /ORD-\d+/.exec(page.url())![0];
  await expect(page.locator('main')).toContainText('<img src=x onerror=');
  await noInjectedElements();
  await page.goto(`/orders/${number}/invoice`);
  await expect(page.getByTestId('invoice')).toBeVisible();
  await noInjectedElements();

  // Administration: the order, the customer, the categories and products.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await signInAsAdmin(page, `/admin/orders/${number}`);
  await expect(page.getByTestId('order-number')).toBeVisible();
  await expect(page.locator('main')).toContainText('<img src=x onerror=');
  await noInjectedElements();
  for (const path of ['/admin/orders', '/admin/customers', '/admin/products', '/admin/categories', '/admin/inventory', '/admin']) {
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.waitForTimeout(500);
    await noInjectedElements();
  }

  // The local e-mail is plain text, so the markup in it is only characters.
  // The message is written by a background sender, so look until it is there.
  let ours = '';
  await expect
    .poll(
      () => {
        const files = existsSync(MAIL_FOLDER) ? readdirSync(MAIL_FOLDER).filter((file) => file.endsWith('.eml')) : [];
        for (const file of files) {
          const text = readFileSync(join(MAIL_FOLDER, file), 'utf8');
          if (text.includes(`To: ${email}`)) {
            ours = text;
          }
        }
        return ours;
      },
      { timeout: 60_000, message: 'the order e-mail exists' },
    )
    .not.toBe('');
  expect(ours).toContain('Content-Type: text/plain');
});
