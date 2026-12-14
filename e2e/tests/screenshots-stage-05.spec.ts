// Pictures of the inventory screens with the demo catalog, for the Stage 05 visual review. It seeds an empty
// catalog, so it is run by itself: SHOTS=1 npx playwright test screenshots-stage-05
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Page, expect } from '@playwright/test';
import { E2E_CONNECTION } from '../database';
import { adminToken, signInAsAdmin } from './catalog';
import { adjustByApi } from './inventory';
import { expectStylesheet, preset, ready, test } from './support';

const ROOT = '../docs/reports/stage-05/screenshots';
const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1440, height: 900 };

test.skip(!process.env.SHOTS, 'Only when pictures are wanted.');

test.beforeAll(() => {
  execFileSync(
    'dotnet',
    ['run', '--no-build', '--project', 'src/ECommerce.Api', '--launch-profile', 'https', '--', 'seed-demo'],
    {
      cwd: resolve(__dirname, '../../backend'),
      stdio: 'inherit',
      env: {
        ...process.env,
        ConnectionStrings__Default: E2E_CONNECTION,
        Auth__SigningKey: process.env.E2E_SIGNING_KEY,
        Storage__Folder: resolve(__dirname, '../.media'),
      },
    },
  );
});

async function settle(page: Page): Promise<void> {
  await expect(page.locator('app-skeleton')).toHaveCount(0);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = 'eager';
        return image.complete ? null : new Promise((done) => (image.onload = image.onerror = done));
      }),
    );
  });
  await page.waitForTimeout(500);
}

async function shoot(page: Page, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

for (const [language, theme] of [
  ['en', 'light'],
  ['ar', 'dark'],
  ['he', 'light'],
] as const) {
  test(`inventory screens, ${language} ${theme}`, async ({ page, request }) => {
    test.setTimeout(180_000);
    const direction = language === 'en' ? 'ltr' : 'rtl';
    const tag = `${language}-${theme}`;
    await page.setViewportSize(PHONE);
    await signInAsAdmin(page);
    await preset(page, language, theme);
    await page.goto('/admin/inventory');
    await ready(page, direction);
    await expectStylesheet(page, direction);

    // Some history to show, once.
    if (language === 'en') {
      const token = await adminToken(request);
      const first = await request.get('https://localhost:7080/api/v1/admin/inventory?pageSize=4', {
        headers: { Authorization: `Bearer ${token}` },
        ignoreHTTPSErrors: true,
      });
      const items = ((await first.json()) as { items: { variantId: number; quantity: number }[] }).items;
      await adjustByApi(request, token, items[0].variantId, 10, 'Delivery from the supplier');
      await adjustByApi(request, token, items[0].variantId, -3, 'Two chipped, one missing at the count');
      await adjustByApi(request, token, items[1].variantId, -items[1].quantity, 'Sold at the fair');
      await adjustByApi(request, token, items[2].variantId, 3 - items[2].quantity, 'Stock count');
      await page.reload();
      await ready(page, direction);
    }

    for (const [device, size] of [
      ['phone', PHONE],
      ['tablet', TABLET],
      ['desktop', DESKTOP],
    ] as const) {
      // Tablet is shown once; Hebrew on the phone only.
      if ((device === 'tablet' && language !== 'en') || (device === 'desktop' && language === 'he')) {
        continue;
      }
      await page.setViewportSize(size);
      await expect(page.locator('app-stock-indicator').first()).toBeVisible();
      await shoot(page, `inventory-${device}-${tag}`);
    }

    await page.setViewportSize(PHONE);
    await page.locator('app-filter-chips button').nth(1).click();
    await expect(page.locator('app-stock-indicator').first()).toBeVisible();
    await shoot(page, `inventory-low-phone-${tag}`);
    await page.locator('app-filter-chips button').nth(0).click();

    await page.locator('[data-action=adjust]').first().click();
    await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
    await page.locator('#adjust-change').fill('+5');
    await page.locator('#adjust-note').fill('Delivery from the supplier');
    await shoot(page, `adjust-phone-${tag}`);
    await page.keyboard.press('Escape');
    await expect(page.locator('ngb-modal-window')).toHaveCount(0);

    await page.locator('[data-action=history]').first().click();
    await expect(page.locator('ngb-modal-window ol li').first()).toBeVisible();
    await shoot(page, `history-phone-${tag}`);
  });
}
