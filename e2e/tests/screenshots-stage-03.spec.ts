// Pictures of the running application, for the Stage 03 visual review.
// npx playwright test screenshots-stage-03
import { Locator, Page, expect } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, register, signIn } from './accounts';
import { LANGUAGES, expectStylesheet, openGallery, preset, ready, test } from './support';

// SHOTS_DIR keeps an earlier set of pictures when they are taken again.
const ROOT = process.env.SHOTS_DIR ?? '../docs/reports/stage-03/screenshots';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** Every picture on the page has arrived, and nothing is still moving. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = 'eager';
        return image.complete ? null : new Promise((done) => (image.onload = image.onerror = done));
      }),
    );
  });
  await page.waitForTimeout(400);
}

async function shoot(page: Page, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: `${ROOT}/${name}.png` });
}

/** The whole page, with the window made as tall as it, so the fixed bars stay at its edges. */
async function shootWhole(page: Page, name: string): Promise<void> {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  await shoot(page, name);
  await page.setViewportSize(size);
}

async function open(page: Page, path: string, language = 'en', theme = 'light'): Promise<void> {
  await preset(page, language, theme);
  await page.goto(path);
  await ready(page, language === 'en' ? 'ltr' : 'rtl');
}

test('screenshot storefront shell', async ({ page }) => {
  for (const [name, size] of [
    ['phone', PHONE],
    ['desktop', DESKTOP],
    ['tablet-landscape', { width: 1024, height: 768 }],
    ['phone-landscape', { width: 844, height: 390 }],
  ] as const) {
    await page.setViewportSize(size);
    await open(page, '/');
    await shoot(page, `storefront-shell/home-${name}`);
  }
  await page.setViewportSize(PHONE);
  await shootWhole(page, 'storefront-shell/home-phone-with-footer');
});

test('screenshot every width', async ({ page }) => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
    [3840, 2160],
  ]) {
    await page.setViewportSize({ width, height });
    await open(page, '/');
    await shoot(page, `responsive/home-${width}x${height}`);
  }
  await page.setViewportSize(PHONE);
  await open(page, '/');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await shootWhole(page, 'responsive/home-390-text-200-percent');
});

for (const language of LANGUAGES) {
  test(`screenshot phone widths (${language.code})`, async ({ page }) => {
    for (const width of [320, 390, 430]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : width === 390 ? 844 : 932 });
      await open(page, '/', language.code);
      await shoot(page, `rtl/home-${width}-${language.code}`);
      await open(page, '/sign-in', language.code);
      await shoot(page, `rtl/sign-in-${width}-${language.code}`);
    }
    await page.setViewportSize(DESKTOP);
    await open(page, '/', language.code);
    await shoot(page, `rtl/home-desktop-${language.code}`);
  });
}

test('screenshot account pages', async ({ page }) => {
  const pages = [
    ['sign-in', '/sign-in'],
    ['register', '/register'],
    ['forgot-password', '/forgot-password'],
    ['reset-password', '/reset-password?email=maya%40example.com&token=x'],
    ['reset-link-missing', '/reset-password'],
    ['access-denied', '/unauthorized'],
    ['not-found', '/no/such/page'],
  ] as const;
  for (const [size, label] of [
    [PHONE, 'phone'],
    [DESKTOP, 'desktop'],
  ] as const) {
    await page.setViewportSize(size);
    for (const [name, path] of pages) {
      await open(page, path);
      await shoot(page, `auth/${name}-${label}`);
    }
  }
  await register(page);
  await page.setViewportSize(PHONE);
  await open(page, '/profile');
  await shootWhole(page, 'auth/profile-phone');
  await page.setViewportSize(DESKTOP);
  await open(page, '/profile');
  await shoot(page, 'auth/profile-desktop');
});

test('screenshot sign-in problems', async ({ page, allow }) => {
  allow(401, '/api/v1/auth/login');
  await page.setViewportSize(PHONE);
  await open(page, '/sign-in?returnUrl=%2Fprofile');
  await shoot(page, 'interactions/sign-in-to-continue-phone');
  await page.locator('main button[type=submit]').click();
  await expect(page.locator('.invalid-feedback').first()).toBeVisible();
  await shoot(page, 'interactions/sign-in-empty-fields-phone');
  await signIn(page, 'nobody@example.com', 'not the password');
  await expect(page.locator('.alert-danger')).toBeVisible();
  await shoot(page, 'interactions/sign-in-refused-phone');
});

test('screenshot administration shell', async ({ page }) => {
  await page.goto('/sign-in');
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL('/admin');
  for (const [language, theme] of [
    ['en', 'light'],
    ['ar', 'light'],
    ['he', 'dark'],
  ]) {
    for (const [size, label] of [
      [PHONE, 'phone'],
      [{ width: 320, height: 568 }, '320'],
      [DESKTOP, 'desktop'],
    ] as const) {
      await page.setViewportSize(size);
      await open(page, '/admin', language, theme);
      await shoot(page, `admin-shell/${label}-${language}-${theme}`);
    }
    await page.setViewportSize(PHONE);
    await page.locator('app-tab-bar [data-nav=more]').click();
    await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
    await shoot(page, `admin-shell/more-menu-${language}-${theme}`);
    await page.keyboard.press('Escape');
  }
});

const SECTIONS = ['basics', 'forms', 'feedback', 'display', 'overlays', 'shells'];

async function shootSections(page: Page, suffix: string): Promise<void> {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height });
  await settle(page);
  for (const section of SECTIONS) {
    const part: Locator = page.locator(`app-gallery-${section}`);
    await part.screenshot({ path: `${ROOT}/gallery/${section}-${suffix}.png` });
  }
  await page.setViewportSize(size);
}

for (const [language, theme, size, label] of [
  ['en', 'light', DESKTOP, 'desktop'],
  ['en', 'dark', DESKTOP, 'desktop'],
  ['en', 'light', PHONE, 'phone'],
  ['ar', 'light', PHONE, 'phone'],
  ['he', 'dark', PHONE, 'phone'],
] as const) {
  test(`screenshot gallery ${label} ${language} ${theme}`, async ({ page }) => {
    await page.setViewportSize(size);
    await preset(page, language, theme);
    await openGallery(page, language === 'en' ? 'ltr' : 'rtl');
    await shootSections(page, `${label}-${language}-${theme}`);
  });
}

test('screenshot gallery with form errors', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openGallery(page, 'ltr');
  await page.getByTestId('sample-form').locator('button[type=submit]').click();
  await expect(page.locator('app-error-summary')).toBeFocused();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: PHONE.width, height });
  await settle(page);
  await page.locator('app-gallery-forms').screenshot({
    path: `${ROOT}/interactions/form-errors-phone.png`,
  });
});

for (const [language, theme] of [
  ['en', 'light'],
  ['ar', 'dark'],
] as const) {
  test(`screenshot overlays (${language} ${theme})`, async ({ page }) => {
    const direction = language === 'en' ? 'ltr' : 'rtl';
    await preset(page, language, theme);
    await page.setViewportSize(PHONE);
    await openGallery(page, direction);
    for (const [button, name] of [
      ['open-dialog', 'sheet'],
      ['open-long', 'long-sheet'],
      ['open-confirm', 'confirm'],
      ['open-preferences', 'preferences'],
      ['open-drawer', 'side-panel'],
    ]) {
      await page.getByTestId(button).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await shoot(page, `interactions/${name}-phone-${language}`);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
      // A message left by the last dialog would cover the next picture.
      const toast = page.locator('app-toast-outlet button');
      if (await toast.count()) {
        await toast.first().click();
      }
    }

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.getByTestId('open-form').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shoot(page, `interactions/form-dialog-tablet-${language}`);
    await page.keyboard.press('Escape');

    await page.getByTestId('toast-error').click();
    await shoot(page, `interactions/error-toast-tablet-${language}`);

    await page.setViewportSize(DESKTOP);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByTestId('language-toggle').click();
    await expect(page.getByTestId('language-menu')).toBeVisible();
    await expectStylesheet(page, direction);
    await shoot(page, `interactions/language-menu-desktop-${language}`);
  });
}
