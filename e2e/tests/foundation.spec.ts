import { expect } from '@playwright/test';
import { LANGUAGES, expectStylesheet, preset, ready, test } from './support';

test('starts in English and reaches the server and database', async ({ page }) => {
  await page.goto('/');

  await ready(page, 'ltr');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(LANGUAGES[0].title);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page).toHaveTitle('Foundation check · Tessel');
});

test('switches between the three languages without reloading, and remembers the choice', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page, 'ltr');
  await page.evaluate(() => ((window as { marker?: boolean }).marker = true));

  for (const language of [LANGUAGES[1], LANGUAGES[2], LANGUAGES[0], LANGUAGES[1]]) {
    await page.getByTestId('language-toggle').click();
    await page.getByTestId('language-menu').locator(`[lang=${language.code}]`).click();

    await expect(page.locator('html')).toHaveAttribute('lang', language.code);
    await expect(page.locator('html')).toHaveAttribute('dir', language.dir);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(language.title);
    await expectStylesheet(page, language.dir);
  }
  expect(await page.evaluate(() => (window as { marker?: boolean }).marker)).toBe(true);

  await page.reload();
  await ready(page, 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(LANGUAGES[1].title);
});

test('mirrors the layout in a right-to-left language', async ({ page }) => {
  const logoCentre = async () => {
    const box = (await page.locator('header app-logo').boundingBox())!;
    return box.x + box.width / 2;
  };
  await page.goto('/');
  await ready(page, 'ltr');
  const width = page.viewportSize()!.width;
  expect(await logoCentre()).toBeLessThan(width / 2);

  await page.getByTestId('language-toggle').click();
  await page.getByTestId('language-menu').locator('[lang=he]').click();
  await expectStylesheet(page, 'rtl');

  expect(await logoCentre()).toBeGreaterThan(width / 2);
});

test('switches theme without reloading, and remembers the choice', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto('/');
  await ready(page, 'ltr');
  expect(await background()).toBe('rgb(255, 255, 255)');

  await page.getByTestId('theme-toggle').click();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
  expect(await background()).toBe('rgb(12, 13, 17)');

  await page.reload();
  await ready(page, 'ltr');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await background()).toBe('rgb(12, 13, 17)');
});

for (const language of LANGUAGES) {
  test(`places the dropdown against its button (${language.code})`, async ({ page }) => {
    await preset(page, language.code, 'light');
    await page.goto('/');
    await ready(page, language.dir);

    await page.getByTestId('language-toggle').click();
    const menu = page.getByTestId('language-menu');
    await expect(menu).toBeVisible();
    await expect
      .poll(async () => {
        const button = (await page.getByTestId('language-toggle').boundingBox())!;
        const box = (await menu.boundingBox())!;
        // "bottom-end": the end edges line up, which is the right in LTR and the left in RTL.
        const edge =
          language.dir === 'ltr'
            ? Math.abs(box.x + box.width - (button.x + button.width))
            : Math.abs(box.x - button.x);
        return edge < 3 && box.y >= button.y + button.height - 3;
      })
      .toBe(true);
  });

  test(`dialog keeps focus, closes with Escape and returns focus (${language.code})`, async ({
    page,
  }) => {
    await preset(page, language.code, 'dark');
    await page.goto('/');
    await ready(page, language.dir);
    const opener = page.getByTestId('open-dialog');

    await opener.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    const content = (await dialog.locator('.modal-content').boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(content.x).toBeGreaterThanOrEqual(0);
    expect(content.x + content.width).toBeLessThanOrEqual(viewport.width);
    expect(Math.abs(content.x + content.width / 2 - viewport.width / 2)).toBeLessThan(12);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test('works with the keyboard alone, with a visible focus indicator', async ({ page }) => {
  await page.goto('/');
  await ready(page, 'ltr');
  const outline = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!);
      return `${style.outlineStyle} ${style.outlineWidth}`;
    });

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();

  const toggle = page.getByTestId('language-toggle');
  await page.getByTestId('theme-toggle').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(toggle).toBeFocused();
  expect(await outline()).toBe('solid 3px');

  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  expect(await outline()).toBe('solid 3px');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expectStylesheet(page, 'rtl');
});

test('the administration area shows only a notice', async ({ page }) => {
  await page.goto('/admin');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Administration');
  await expect(page.locator('main input, main form, main table')).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to the store' }).last().click();
  await expect(page).toHaveURL('/');
});

test('an unknown address shows the not-found page', async ({ page }) => {
  await page.goto('/no/such/page');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});
