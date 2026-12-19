import { APIRequestContext, Page, expect } from '@playwright/test';
import { ADMIN_EMAIL, PASSWORD } from './accounts';
import { API, adminToken, signInAsAdmin, violations } from './catalog';
import { bearer, fillCart, placeOrder, shopper, signInTo, simulate } from './orders';
import { onSale } from './shop';
import { LANGUAGES, THEMES, expectStylesheet, overflowing, preset, test } from './support';

const money = (amount: number) => `${amount < 0 ? '-' : ''}₪${Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface Summary {
  netRevenue: number;
  grossRevenue: number;
  totalCustomers: number;
  ordersNeedingRefund: number;
}

async function summary(request: APIRequestContext): Promise<Summary> {
  const reply = await request.get(`${API}/admin/dashboard`, { headers: bearer(await adminToken(request)), ignoreHTTPSErrors: true });
  expect(reply.status()).toBe(200);
  return reply.json();
}

async function settingsOf(request: APIRequestContext) {
  const token = await adminToken(request);
  const reply = await request.get(`${API}/admin/settings`, { headers: bearer(token), ignoreHTTPSErrors: true });
  expect(reply.status()).toBe(200);
  return { token, settings: (await reply.json()) as Record<string, unknown> };
}

/** E2E-07: the administrator's day. */
test('an administrator reads the dashboard, changes a setting, deactivates a customer and finds it in the log', async ({
  page,
  request,
  allow,
}) => {
  allow(401, '/api/v1');
  allow(403, '/api/v1/auth/login');
  const product = await onSale(request, { price: 100, stock: 20 });
  const account = await shopper(request, product, 1);
  const owed = await placeOrder(request, account.token, 'Electronic');
  await simulate(request, account.token, owed, 'duplicate_charge');
  await expect.poll(async () => (await summary(request)).ordersNeedingRefund, { timeout: 30_000 }).toBeGreaterThan(0);
  const before = await settingsOf(request);

  try {
    // The dashboard: the refund alert first, the figures as the server computed them.
    await signInAsAdmin(page, '/admin');
    await expect(page.getByTestId('admin-user')).toHaveText(ADMIN_EMAIL);
    const figures = await summary(request);
    await expect(page.getByTestId('refund-alert')).toBeVisible();
    await expect(page.getByTestId('kpi-net')).toContainText(money(figures.netRevenue));
    await expect(page.getByTestId('kpi-gross')).toContainText(money(figures.grossRevenue));
    await expect(page.getByTestId('kpi-customers')).toContainText(String(figures.totalCustomers));
    await expect(page.getByTestId('sales-chart')).toBeVisible();
    await page.locator('[data-view=table]').click();
    await expect(page.getByTestId('sales-table').locator('tbody tr')).toHaveCount(7);
    await page.locator('app-filter-chips button').nth(1).click();
    await page.locator('[data-view=table]').click();
    await expect(page.getByTestId('sales-table').locator('tbody tr')).toHaveCount(30);

    // The refund alert leads to the orders that need one.
    await page.getByTestId('refund-alert').getByRole('link').click();
    await expect(page).toHaveURL(/\/admin\/orders\?needsRefund=true/);
    await expect(page.getByTestId('admin-order-link').filter({ hasText: owed })).toBeVisible();

    // A setting: saved, shown again after a reload, and used by the next quote.
    await page.goto('/admin/settings');
    await page.locator('#delivery-fee').fill('12.5');
    await page.locator('#free-delivery').fill('');
    await page.getByTestId('save-settings').click();
    await expect(page.getByRole('status').or(page.locator('app-toast-outlet'))).toContainText('Settings saved');
    await page.reload();
    await expect(page.locator('#delivery-fee')).toHaveValue('12.5');
    await fillCart(request, account.token, product, 1);
    const quote = await request.post(`${API}/checkout/quote`, { data: {}, headers: bearer(account.token), ignoreHTTPSErrors: true });
    expect(((await quote.json()) as { deliveryFee: number }).deliveryFee).toBe(12.5);

    // An invalid value is refused on the page and nothing is saved.
    await page.locator('#tax-rate').fill('101');
    await page.getByTestId('save-settings').click();
    await expect(page.locator('#tax-rate')).toHaveAttribute('aria-invalid', 'true');
    await page.reload();
    await expect(page.locator('#tax-rate')).toHaveValue('18');

    // A customer: found by e-mail, deactivated with the consequences stated, locked out, reactivated.
    await page.goto('/admin/customers');
    await page.getByRole('searchbox').fill(account.email);
    await page.getByRole('searchbox').press('Enter');
    await expect(page.getByTestId('customer-link')).toHaveCount(1);
    await page.getByTestId('customer-link').click();
    await expect(page.getByTestId('customer-email')).toHaveText(account.email);
    await expect(page.locator('body')).not.toContainText(/password hash|security stamp/i);
    await page.locator('[data-action=deactivate]').click();
    await expect(page.getByRole('dialog')).toContainText('signed out everywhere');
    await page.getByRole('dialog').locator('[data-choice=confirm]').click();
    await expect(page.getByTestId('customer-state')).toContainText('Deactivated');
    const me = await request.get(`${API}/me`, { headers: bearer(account.token), ignoreHTTPSErrors: true });
    expect(me.status()).toBe(401);
    await page.locator('[data-action=reactivate]').click();
    await page.getByRole('dialog').locator('[data-choice=confirm]').click();
    await expect(page.getByTestId('customer-state')).toContainText('Active');
    await page.locator('[data-action=deactivate]').click();
    await page.getByRole('dialog').locator('[data-choice=confirm]').click();
    await expect(page.getByTestId('customer-state')).toContainText('Deactivated');

    // The activity log shows both.
    await page.goto('/admin/settings?section=activity');
    await expect(page.locator('app-activity-log')).toContainText('Customer deactivated');
    await expect(page.locator('app-activity-log')).toContainText('Settings changed');
    await expect(page.locator('app-activity-log')).toContainText('Customer reactivated');
  } finally {
    await request.put(`${API}/admin/settings`, {
      data: { ...before.settings, rowVersion: ((await settingsOf(request)).settings as { rowVersion: string }).rowVersion },
      headers: bearer(before.token),
      ignoreHTTPSErrors: true,
    });
  }
});

test('a deactivated customer is signed out of the browser and cannot order', async ({ page, request, allow }) => {
  allow(401, '/api/v1');
  allow(403, '/api/v1/auth/login');
  const product = await onSale(request, { price: 50, stock: 5 });
  const account = await shopper(request, product, 1);
  await signInTo(page, account.email, '/profile');
  const adminId = await adminToken(request);
  const list = await request.get(`${API}/admin/customers?q=${encodeURIComponent(account.email)}`, { headers: bearer(adminId), ignoreHTTPSErrors: true });
  const id = ((await list.json()) as { items: { id: string }[] }).items[0].id;

  const off = await request.post(`${API}/admin/customers/${id}/deactivate`, { headers: bearer(adminId), ignoreHTTPSErrors: true });
  expect(off.status()).toBe(200);

  await page.reload();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.locator('input[name=email]').fill(account.email);
  await page.locator('input[name=password]').fill(PASSWORD);
  await page.locator('main button[type=submit]').click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  const order = await request.post(`${API}/checkout/quote`, { data: {}, headers: bearer(account.token), ignoreHTTPSErrors: true });
  expect(order.status()).toBe(401);
});

const WIDTHS = [320, 768, 1440];

async function checked(page: Page, what: string, dir: 'ltr' | 'rtl'): Promise<void> {
  await expectStylesheet(page, dir);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => overflowing(page), `${what} at ${width}`).toEqual([]);
  }
  expect(await violations(page), what).toEqual([]);
}

for (const { code, dir } of LANGUAGES) {
  for (const theme of THEMES) {
    test(`dashboard, customers, settings and activity fit and pass the checks in ${code}, ${theme}`, async ({ page, request }) => {
      const product = await onSale(request, { price: 120, stock: 20 });
      const account = await shopper(request, product, 1);
      await placeOrder(request, account.token, 'CashOnDelivery');
      await preset(page, code, theme);

      await signInAsAdmin(page, '/admin');
      await expect(page.getByTestId('kpi-net')).toBeVisible();
      await expect(page.getByTestId('sales-chart')).toBeVisible();
      await checked(page, 'dashboard', dir);
      await page.locator('[data-view=table]').click();
      await expect(page.getByTestId('sales-table')).toBeVisible();
      await checked(page, 'dashboard table', dir);

      await page.goto('/admin/customers');
      await expect(page.getByTestId('customer-link').first()).toBeVisible();
      await checked(page, 'customers', dir);
      await page.getByTestId('customer-link').first().click();
      await expect(page.getByTestId('customer-email')).toBeVisible();
      await checked(page, 'customer', dir);
      await page.locator('[data-action=deactivate]').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await checked(page, 'deactivate dialog', dir);
      await page.getByRole('dialog').locator('[data-choice=cancel]').click();

      await page.goto('/admin/settings');
      await expect(page.locator('#store-name')).toBeVisible();
      await checked(page, 'settings', dir);
      await page.goto('/admin/settings?section=activity');
      await expect(page.locator('app-activity-log app-data-list')).toBeVisible();
      await checked(page, 'activity log', dir);
    });
  }
}
