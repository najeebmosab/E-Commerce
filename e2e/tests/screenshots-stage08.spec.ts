import { mkdirSync } from 'node:fs';
import { expect } from '@playwright/test';
import { signInAsAdmin } from './catalog';
import { placeOrder, shopper, simulate } from './orders';
import { onSale } from './shop';
import { expectStylesheet, preset, test } from './support';

// Pictures of the running administration, for the Stage 08 report.
const folder = '../docs/reports/screenshots/stage-08';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const views = [
  { name: 'dashboard', path: '/admin', wait: 'kpi-net' },
  { name: 'customers', path: '/admin/customers', wait: 'customer-link' },
  { name: 'settings', path: '/admin/settings', wait: 'save-settings' },
  { name: 'activity', path: '/admin/settings?section=activity', wait: '' },
] as const;
const looks = [
  { tag: 'desktop-en-light', size: DESKTOP, lang: 'en', dir: 'ltr', theme: 'light' },
  { tag: 'desktop-he-dark', size: DESKTOP, lang: 'he', dir: 'rtl', theme: 'dark' },
  { tag: 'mobile-ar-light', size: PHONE, lang: 'ar', dir: 'rtl', theme: 'light' },
  { tag: 'mobile-en-dark', size: PHONE, lang: 'en', dir: 'ltr', theme: 'dark' },
] as const;

test('screenshots of the Stage 08 pages', async ({ page, request }) => {
  test.setTimeout(240_000);
  mkdirSync(folder, { recursive: true });
  const product = await onSale(request, { price: 120, stock: 3, name: 'Desk lamp in brushed brass' });
  const account = await shopper(request, product, 2);
  const number = await placeOrder(request, account.token, 'Electronic');
  await simulate(request, account.token, number, 'success');

  for (const look of looks) {
    await page.setViewportSize(look.size);
    await preset(page, look.lang, look.theme);
    await signInAsAdmin(page, '/admin');
    for (const view of views) {
      await page.goto(view.path);
      await expect(page.locator('main h1').first()).toBeVisible();
      if (view.wait) await expect(page.getByTestId(view.wait).first()).toBeVisible();
      if (view.name === 'activity') await expect(page.locator('app-activity-log app-data-list')).toBeVisible();
      await expectStylesheet(page, look.dir);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${folder}/${view.name}-${look.tag}.png` });
    }
    await page.goto('/admin/customers');
    await page.getByTestId('customer-link').first().click();
    await expect(page.getByTestId('customer-email')).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${folder}/customer-${look.tag}.png` });
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
  }
});
