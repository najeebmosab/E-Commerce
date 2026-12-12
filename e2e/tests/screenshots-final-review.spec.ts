// Pictures for the Stage 03 final corrections: what changed, and the pages in the other languages
// at the narrowest widths. npx playwright test screenshots-final-review
import { Page, expect } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { ADMIN_EMAIL, ADMIN_PASSWORD, register, signIn } from './accounts';
import { LANGUAGES, openGallery, preset, ready, test } from './support';

const ROOT = '../docs/reports/stage-03/final-review';
const NARROW = { width: 320, height: 568 };
const PHONE = { width: 390, height: 844 };

async function shoot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

async function shootWhole(page: Page, name: string): Promise<void> {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  await shoot(page, name);
  await page.setViewportSize(size);
}

async function open(page: Page, path: string, language: string, theme = 'light'): Promise<void> {
  await preset(page, language, theme);
  await page.goto(path);
  await ready(page, language === 'en' ? 'ltr' : 'rtl');
}

test('sign-in from the administration address, and tab titles', async ({ page }) => {
  const titles: string[] = [];
  for (const { code } of LANGUAGES) {
    for (const [size, label] of [
      [PHONE, 'phone'],
      [{ width: 1440, height: 900 }, 'desktop'],
    ] as const) {
      await page.setViewportSize(size);
      await open(page, '/admin', code);
      await shoot(page, `sign-in/${code}-${label}`);
    }
    for (const path of [
      '/',
      '/admin',
      '/register',
      '/forgot-password',
      '/reset-password',
      '/unauthorized',
      '/no-such-page',
      '/dev/gallery',
    ]) {
      await open(page, path, code);
      await expect(page).not.toHaveTitle(/^Tessel$|\w+\.\w+/);
      titles.push(`${code} | ${path} -> ${new URL(page.url()).pathname} | ${await page.title()}`);
    }
  }
  mkdirSync(ROOT, { recursive: true });
  writeFileSync(`${ROOT}/browser-titles.txt`, titles.join('\n') + '\n');
});

for (const language of ['ar', 'he'] as const) {
  test(`account pages at 320px (${language})`, async ({ page }) => {
    await page.setViewportSize(NARROW);
    for (const [name, path] of [
      ['sign-in', '/sign-in'],
      ['register', '/register'],
      ['forgot-password', '/forgot-password'],
      ['reset-password', '/reset-password?email=maya%40example.com&token=x'],
      ['access-denied', '/unauthorized'],
      ['not-found', '/no/such/page'],
    ]) {
      await open(page, path, language);
      await shootWhole(page, `mobile/${name}-320-${language}`);
    }
    await open(page, '/register', language, 'dark');
    await page.locator('main button[type=submit]').click();
    await expect(page.locator('.invalid-feedback').first()).toBeVisible();
    await shootWhole(page, `mobile/register-errors-320-${language}-dark`);
    await register(page);
    await open(page, '/profile', language);
    await shootWhole(page, `mobile/profile-320-${language}`);
    await page.setViewportSize(PHONE);
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await shootWhole(page, `mobile/profile-390-${language}-text-200`);
  });
}

test('administration shell at tablet and landscape sizes', async ({ page }) => {
  await page.goto('/sign-in');
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL('/admin');
  for (const [width, height] of [
    [430, 932],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await open(page, '/admin', 'en');
    await shoot(page, `admin/admin-${width}x${height}`);
  }
});

for (const [language, theme] of [
  ['en', 'light'],
  ['ar', 'dark'],
  ['he', 'light'],
] as const) {
  test(`a message inside a dialog (${language} ${theme})`, async ({ page }) => {
    await preset(page, language, theme);
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await openGallery(page, language === 'en' ? 'ltr' : 'rtl');
      await page.getByTestId('open-dialog').click();
      await page.getByTestId('sheet-toast').click();
      await expect(page.locator('app-dialog-toasts .toast')).toBeVisible();
      await shoot(page, `dialogs/sheet-with-message-${width}x${height}-${language}-${theme}`);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await page.setViewportSize(PHONE);
    await openGallery(page, language === 'en' ? 'ltr' : 'rtl');
    await page.getByTestId('open-drawer').click();
    await page.getByTestId('drawer-toast').click();
    await shoot(page, `dialogs/side-panel-with-message-${language}-${theme}`);
  });
}

test.describe('when translation files cannot be loaded', () => {
  test.use({ problems: [async ({}, use) => use([]), { auto: true }] });

  for (const { code } of LANGUAGES) {
    test(`the last-resort screen (${code})`, async ({ page }) => {
      await page.setViewportSize(PHONE);
      await preset(page, code, 'light');
      await page.route('**/i18n/**', (route) => route.abort());
      await page.goto('/sign-in');
      await expect(page.getByRole('alert')).toBeVisible();
      await shoot(page, `failures/no-texts-${code}`);
    });
  }

  test('English shown when Arabic cannot be loaded', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await preset(page, 'ar', 'light');
    await page.route('**/ar.json', (route) => route.abort());
    await page.goto('/sign-in');
    await expect(page.getByTestId('toast')).toBeVisible();
    await shoot(page, 'failures/arabic-unavailable-english-shown');
  });
});
