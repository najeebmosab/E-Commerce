// VR-001, VR-002 and VR-004 on the production build.
import { expect, test } from '@playwright/test';

const KEY = /\b(common|storefront|admin|auth|gallery)(\.[A-Za-z_]\w*)+/;

test('the administration address shows translated text and a translated title', async ({
  page,
}) => {
  for (const [language, heading, title] of [
    ['en', 'Welcome back', 'Sign in · Tessel'],
    ['ar', 'أهلاً بعودتك', 'تسجيل الدخول · Tessel'],
    ['he', 'טוב לראות אתכם שוב', 'כניסה · Tessel'],
  ]) {
    await page.goto('/');
    await page.evaluate((code) => localStorage.setItem('lang', code), language);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page).toHaveTitle(title);
    expect(await page.locator('body').innerText()).not.toMatch(KEY);
  }
});

test('one lost translation file does not leave keys on the page', async ({ page }) => {
  let lost = false;
  await page.route('**/i18n/auth/en.json', (route) => {
    if (lost) {
      return route.continue();
    }
    lost = true;
    return route.abort();
  });

  await page.goto('/sign-in');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back');
  expect(await page.locator('body').innerText()).not.toMatch(KEY);
});

test('only the account pages ask for their picture before the application starts', async ({
  page,
}) => {
  const preload = page.locator('head link[rel=preload][href="images/auth-hero.webp"]');
  await page.goto('/sign-in');
  await expect(preload).toHaveCount(1);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(preload).toHaveCount(0);
});
