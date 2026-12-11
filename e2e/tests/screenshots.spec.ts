import { expect } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, register, signIn } from './accounts';
import { expectStylesheet, preset, test } from './support';

// Pictures of the running application, for the stage report.
const folder = '../docs/reports/screenshots/stage-02';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const shots = [
  { name: 'desktop-sign-in-en', size: DESKTOP, lang: 'en', dir: 'ltr', theme: 'light', path: '/sign-in' },
  { name: 'desktop-register-ar-dark', size: DESKTOP, lang: 'ar', dir: 'rtl', theme: 'dark', path: '/register' },
  { name: 'mobile-sign-in-ar', size: PHONE, lang: 'ar', dir: 'rtl', theme: 'light', path: '/sign-in' },
  { name: 'mobile-register-he', size: PHONE, lang: 'he', dir: 'rtl', theme: 'light', path: '/register' },
  { name: 'mobile-forgot-en-dark', size: PHONE, lang: 'en', dir: 'ltr', theme: 'dark', path: '/forgot-password' },
  {
    name: 'mobile-reset-en',
    size: PHONE,
    lang: 'en',
    dir: 'ltr',
    theme: 'light',
    path: '/reset-password?email=maya%40example.com&token=x',
  },
] as const;

for (const shot of shots) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.setViewportSize(shot.size);
    await preset(page, shot.lang, shot.theme);
    await page.goto(shot.path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectStylesheet(page, shot.dir);
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.locator('.auth-art img').evaluate((i: HTMLImageElement) => i.complete)).toBe(true);

    await page.screenshot({ path: `${folder}/${shot.name}.png` });
  });
}

test('screenshot a refused sign-in', async ({ page, allow }) => {
  allow(401, '/api/v1/auth/login');
  await page.setViewportSize(PHONE);
  await page.goto('/sign-in');
  await signIn(page, 'nobody@example.com', 'not the password');
  await expect(page.locator('.alert-danger')).toBeVisible();
  await expectStylesheet(page, 'ltr');

  await page.screenshot({ path: `${folder}/mobile-sign-in-refused-en.png` });
});

test('screenshot the account page', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await register(page, `maya.${Date.now()}@example.com`);
  await expectStylesheet(page, 'ltr');

  await page.screenshot({ path: `${folder}/mobile-account-en.png` });
});

test('screenshot the administration area', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/sign-in?returnUrl=%2Fadmin');
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.getByTestId('admin-user')).toBeVisible();
  await expectStylesheet(page, 'ltr');

  await page.screenshot({ path: `${folder}/desktop-admin-en.png` });
});
