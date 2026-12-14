// Pictures of the cart and account screens with the demo catalog, for the Stage 06 visual review. It seeds an
// empty catalog, so it is run by itself: SHOTS=1 npx playwright test screenshots-stage-06
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Page, expect } from '@playwright/test';
import { E2E_CONNECTION } from '../database';
import { register } from './accounts';
import { API } from './catalog';
import { expectStylesheet, preset, test } from './support';

const ROOT = '../docs/reports/stage-06/screenshots';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

test.skip(!process.env.SHOTS, 'Only when pictures are wanted.');

test.beforeAll(() => {
  execFileSync(
    'dotnet',
    [
      'run',
      '--no-build',
      '-c',
      process.env.E2E_CONFIGURATION ?? 'Debug',
      '--project',
      'src/ECommerce.Api',
      '--no-launch-profile',
      '--',
      'seed-demo',
    ],
    {
      cwd: resolve(__dirname, '../../backend'),
      stdio: 'inherit',
      env: {
        ...process.env,
        ASPNETCORE_ENVIRONMENT: 'Development',
        ConnectionStrings__Default: E2E_CONNECTION,
        Auth__SigningKey: process.env.E2E_SIGNING_KEY,
        Storage__Folder: resolve(__dirname, '../.media'),
      },
    },
  );
});

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page.locator('app-skeleton')).toHaveCount(0);
  // Messages that pass would cover what is being shown.
  await expect(page.locator('app-toast-outlet .toast')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = 'eager';
        return image.complete ? null : new Promise((done) => (image.onload = image.onerror = done));
      }),
    );
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

for (const [language, theme] of [
  ['en', 'light'],
  ['ar', 'dark'],
  ['he', 'light'],
] as const) {
  test(`cart and account screens, ${language} ${theme}`, async ({ page, request }) => {
    test.setTimeout(240_000);
    const direction = language === 'en' ? 'ltr' : 'rtl';
    const tag = `${language}-${theme}`;
    const list = await (
      await request.get(`${API}/products?inStock=true&pageSize=3`, { ignoreHTTPSErrors: true })
    ).json();
    const products = list.items as { slug: string }[];

    await preset(page, language, theme);
    await page.setViewportSize(PHONE);
    for (const product of products) {
      await page.goto(`/products/${product.slug}`);
      await expectStylesheet(page, direction);
      await page.getByTestId('add-to-cart').click();
      await expect(page.locator('app-tab-bar .count')).toBeVisible();
    }
    await shoot(page, `product-phone-${tag}`);
    await page.goto('/cart');
    await expect(page.getByTestId('cart-line')).toHaveCount(3);
    await shoot(page, `cart-guest-phone-${tag}`);
    await page.setViewportSize(DESKTOP);
    await shoot(page, `cart-guest-desktop-${tag}`);

    // Registering merges the guest cart into the new account.
    await register(page);
    await page.goto('/cart');
    await expect(page.getByTestId('cart-line')).toHaveCount(3);
    await shoot(page, `cart-customer-desktop-${tag}`);

    await page.goto('/profile?tab=addresses');
    await page.locator('app-address-book button').first().click();
    for (const [name, value] of [
      ['label', 'Home'],
      ['recipientName', 'Maya Cohen'],
      ['phone', '+972 50 000 0000'],
      ['city', 'Haifa'],
      ['street', 'HaNamal 12'],
      ['building', '3'],
    ]) {
      await page.locator(`input[name=${name}]`).fill(value);
    }
    await shoot(page, `address-form-desktop-${tag}`);
    await page.locator('input[name=building]').press('Enter');
    await expect(page.getByTestId('address')).toHaveCount(1);
    await shoot(page, `addresses-desktop-${tag}`);
    await page.setViewportSize(PHONE);
    await shoot(page, `addresses-phone-${tag}`);
    await page.goto('/profile');
    await shoot(page, `profile-phone-${tag}`);
  });
}
