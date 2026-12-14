import { chromium, expect } from '@playwright/test';
import { WEB_ORIGIN } from '../ports';
import { signIn, signOut } from './accounts';
import { API, adminToken, signInAsAdmin } from './catalog';
import { addToCart, cartOf, customer, line, lines, onSale, variantOf } from './shop';
import { test } from './support';

test('a guest cart is priced by the server and survives a reload', async ({ page, request }) => {
  const product = await onSale(request, { price: 80, stock: 3 });

  await addToCart(page, product, 2);
  await expect(page.getByTestId('cart-count')).toHaveText('2');
  // As many as there are, and no more.
  await addToCart(page, product, 1);
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByText('Your cart already holds as many')).toBeVisible();

  await page.getByTestId('cart-link').click();
  await expect(line(page, product).locator('output')).toHaveText('3');
  await expect(page.getByTestId('subtotal')).toHaveText('₪240.00');
  await expect(page.getByTestId('total')).toContainText('₪');
  await line(page, product).locator('[data-step=down]').click();
  await expect(page.getByTestId('subtotal')).toHaveText('₪160.00');
  await page.reload();
  await expect(line(page, product).locator('output')).toHaveText('2');
  await expect(page.getByRole('button', { name: /check ?out/i })).toHaveCount(0);

  await line(page, product).getByTestId('remove-line').click();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(line(page, product).locator('output')).toHaveText('2');

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cart')!));
  expect(Object.keys(stored.items[0]).sort()).toEqual(['quantity', 'variantId']);
});

test('a guest cart is there after the browser is closed and opened again', async ({
  request,
}, info) => {
  const product = await onSale(request);
  const profile = info.outputPath('browser-profile');
  const open = () =>
    chromium.launchPersistentContext(profile, { baseURL: WEB_ORIGIN });

  const first = await open();
  await addToCart(first.pages()[0], product, 2);
  await first.close();

  const second = await open();
  const page = second.pages()[0];
  await page.goto('/cart');
  await expect(line(page, product).locator('output')).toHaveText('2');
  await second.close();
});

test('signing in merges the guest cart once, and the cart follows the account', async ({
  page,
  request,
  browser,
  allow,
}) => {
  const first = await onSale(request);
  const second = await onSale(request);
  const account = await customer(request);
  await request.post(`${API}/cart/items`, {
    data: { variantId: await variantOf(request, first), quantity: 1 },
    headers: { Authorization: `Bearer ${account.token}` },
    ignoreHTTPSErrors: true,
  });

  await addToCart(page, first, 2);
  await addToCart(page, second, 1);
  await page.goto('/cart');
  await page.getByTestId('cart-sign-in').click();
  await signIn(page, account.email);

  await expect(page).toHaveURL('/cart');
  await expect(line(page, first).locator('output')).toHaveText('3');
  await expect(line(page, second).locator('output')).toHaveText('1');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cart'))).toBeNull();

  // Reloading, or signing out and in again, adds nothing.
  await page.reload();
  await expect(line(page, first).locator('output')).toHaveText('3');
  await page.goto('/profile');
  await signOut(page);
  await page.goto('/cart');
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  await page.goto('/sign-in');
  await signIn(page, account.email);
  await expect(page).toHaveURL('/profile');
  await page.goto('/cart');
  await expect(line(page, first).locator('output')).toHaveText('3');
  expect((await cartOf(request, account.token)).lines.map((l) => l.quantity)).toEqual([3, 1]);

  // A second browser shows the same cart (AC-CART-04).
  const other = await browser.newPage();
  await other.goto('/sign-in');
  await signIn(other, account.email);
  await expect(other).toHaveURL('/profile');
  await expect(other.getByTestId('cart-count')).toHaveText('4');
  await other.goto('/cart');
  await expect(line(other, first).locator('output')).toHaveText('3');
  await other.close();
  allow(401, '/api/v1/auth/refresh');
});

test('a merge whose answer is lost is sent again and adds nothing twice', async ({
  page,
  request,
  allowed,
}) => {
  const product = await onSale(request, { stock: 9 });
  const account = await customer(request);
  await addToCart(page, product, 2);

  const keys: string[] = [];
  let lose = true;
  await page.route('**/api/v1/cart/merge', async (route) => {
    keys.push(route.request().postDataJSON().mergeKey);
    if (lose) {
      lose = false;
      // The server does the work; the browser never hears of it.
      await route.fetch();
      await route.fulfill({ status: 503, body: '' });
    } else {
      await route.continue();
    }
  });
  allowed.push([503, '/api/v1/cart/merge']);

  await page.goto('/sign-in');
  await signIn(page, account.email);
  await expect(page.getByText('Your cart could not be moved')).toBeVisible();
  await page.goto('/cart');

  await expect(line(page, product).locator('output')).toHaveText('2');
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cart'))).toBeNull();
});

test('a merge is capped at the stock and says so', async ({ page, request }) => {
  const product = await onSale(request, { stock: 2 });
  const account = await customer(request);
  await request.post(`${API}/cart/items`, {
    data: { variantId: await variantOf(request, product), quantity: 1 },
    headers: { Authorization: `Bearer ${account.token}` },
    ignoreHTTPSErrors: true,
  });
  await addToCart(page, product, 2);

  await page.goto('/sign-in?returnUrl=%2Fcart');
  await signIn(page, account.email);

  await expect(page.getByTestId('merge-notice')).toContainText(
    `${product.name}: the quantity was lowered to 2`,
  );
  await expect(line(page, product).locator('output')).toHaveText('2');
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.getByTestId('merge-notice')).toHaveCount(0);
});

test('a price change, less stock and a withdrawn product are shown and put right', async ({
  page,
  request,
  allow,
}) => {
  const token = await adminToken(request);
  const headers = { Authorization: `Bearer ${token}` };
  const short = await onSale(request, { token, stock: 5 });
  const dearer = await onSale(request, { token, price: 100 });
  const gone = await onSale(request, { token });
  const account = await customer(request);
  for (const [product, quantity] of [
    [short, 4],
    [dearer, 1],
    [gone, 1],
  ] as const) {
    await request.post(`${API}/cart/items`, {
      data: { variantId: await variantOf(request, product), quantity },
      headers: { Authorization: `Bearer ${account.token}` },
      ignoreHTTPSErrors: true,
    });
  }

  // The administrator changes all three behind the customer's back.
  await request.post(`${API}/admin/inventory/${await variantOf(request, short)}/adjustments`, {
    data: { quantityChange: -3, note: 'Counted', clientRequestId: crypto.randomUUID() },
    headers,
    ignoreHTTPSErrors: true,
  });
  const detail = async (id: number) =>
    (await request.get(`${API}/admin/products/${id}`, { headers, ignoreHTTPSErrors: true })).json();
  const variant = (await detail(dearer.id)).variants[0];
  const edited = await request.put(`${API}/admin/products/${dearer.id}/variants/${variant.id}`, {
    data: { sku: variant.sku, price: 130, isActive: true, rowVersion: variant.rowVersion },
    headers,
    ignoreHTTPSErrors: true,
  });
  expect(edited.ok(), await edited.text()).toBe(true);
  const archived = await detail(gone.id);
  const withdrawn = await request.post(`${API}/admin/products/${gone.id}/status`, {
    data: { status: 'Archived', rowVersion: archived.rowVersion },
    headers,
    ignoreHTTPSErrors: true,
  });
  expect(withdrawn.ok(), await withdrawn.text()).toBe(true);

  await page.goto('/sign-in?returnUrl=%2Fcart');
  await signIn(page, account.email);

  await expect(page.getByText('Some items are no longer available')).toBeVisible();
  await expect(page.getByText(`${dearer.name} is now ₪130.00 (was ₪100.00)`)).toBeVisible();
  await expect(line(page, gone)).toContainText('No longer available');
  await line(page, short).getByTestId('use-available').click();
  await expect(line(page, short).locator('output')).toHaveText('2');
  await line(page, gone).getByTestId('remove-line').click();
  await expect(lines(page)).toHaveCount(2);
  await expect(page.getByText('Some items are no longer available')).toHaveCount(0);
  allow(401, '/api/v1/auth/refresh');
});

test('an administrator has no cart', async ({ page, request }) => {
  const product = await onSale(request);

  await signInAsAdmin(page);
  await page.goto(`/products/${product.slug}`);
  await expect(page.locator('main h1')).toHaveText(product.name);
  await expect(page.getByTestId('add-to-cart')).toHaveCount(0);
  await expect(page.getByTestId('cart-link')).toHaveCount(0);
  await page.goto('/cart');
  await expect(page.getByText('Administrators do not shop')).toBeVisible();
});
