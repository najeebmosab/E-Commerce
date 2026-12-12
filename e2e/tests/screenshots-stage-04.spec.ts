// Pictures of the catalog screens with the demo catalog, for the Stage 04 visual review. It seeds an empty
// catalog, so it is run by itself: SHOTS=1 npx playwright test screenshots-stage-04
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Page, expect } from '@playwright/test';
import { E2E_CONNECTION } from '../database';
import { signInAsAdmin } from './catalog';
import { expectStylesheet, preset, ready, test } from './support';

const ROOT = '../docs/reports/stage-04/screenshots';
const PHONE = { width: 390, height: 844 };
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

/** Every picture has arrived, nothing is still loading or moving. */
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

/** The whole page, with the window made as tall as it, so the fixed bars stay at its edges. */
async function shoot(page: Page, name: string): Promise<void> {
  await settle(page);
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  await settle(page);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
  await page.setViewportSize(size);
}

const LAMP = '/products/dune-dome-lamp';

for (const [language, theme] of [
  ['en', 'light'],
  ['ar', 'dark'],
  ['he', 'light'],
] as const) {
  test(`storefront and administration, ${language} ${theme}`, async ({ page }) => {
    test.setTimeout(240_000);
    const direction = language === 'en' ? 'ltr' : 'rtl';
    const tag = `${language}-${theme}`;
    await page.setViewportSize(PHONE);
    await signInAsAdmin(page, '/admin/products');
    await preset(page, language, theme);
    const open = async (path: string) => {
      await page.goto(path);
      await ready(page, direction);
      await expectStylesheet(page, direction);
    };

    for (const [device, size] of [
      ['phone', PHONE],
      ['desktop', DESKTOP],
    ] as const) {
      // Hebrew is checked on the phone only.
      if (language === 'he' && device === 'desktop') {
        continue;
      }
      await page.setViewportSize(size);
      for (const [name, path] of [
        ['home', '/'],
        ['products', '/products'],
        ['product', LAMP],
        ['admin-products', '/admin/products'],
        ['admin-categories', '/admin/categories'],
      ]) {
        await open(path);
        await shoot(page, `${name}-${device}-${tag}`);
      }
      await open('/admin/products');
      await page.locator('app-data-list a').first().click();
      await ready(page, direction);
      await shoot(page, `admin-editor-${device}-${tag}`);
    }

    await page.setViewportSize(PHONE);
    await open('/products?inStock=true&maxPrice=200');
    await shoot(page, `products-filtered-phone-${tag}`);
    await page.getByTestId('open-filters').click();
    await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
    await expect(page.getByTestId('apply-filters')).toContainText(/\d/);
    await settle(page);
    await page.screenshot({ path: `${ROOT}/filters-phone-${tag}.png` });
  });
}
