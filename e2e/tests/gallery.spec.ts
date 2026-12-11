// The component gallery: every shared component in a real browser.
import { Page, expect } from '@playwright/test';
import { GALLERY, LANGUAGES, openGallery, overflowing, preset, test } from './support';

const WIDTHS = [320, 390, 430, 768, 1024, 1440, 1920, 3840];

/** A key that has no translation is shown as the key itself. */
const untranslated = (page: Page) =>
  page.evaluate(
    () =>
      document.body.innerText.match(/\b(gallery|common|storefront|admin|auth)\.[a-z]+[\w.]*/gi) ?? [],
  );

for (const language of LANGUAGES) {
  for (const [index, width] of WIDTHS.entries()) {
    const theme = index % 2 ? 'dark' : 'light';
    test(`fits ${width}px with every text translated (${language.code} ${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
      await preset(page, language.code, theme);
      await openGallery(page, language.dir);

      expect(await overflowing(page)).toEqual([]);
      expect(await untranslated(page)).toEqual([]);
    });
  }

  test(`the form explains what is missing, then accepts it (${language.code})`, async ({ page }) => {
    await preset(page, language.code, 'light');
    await openGallery(page, language.dir);
    const form = page.getByTestId('sample-form');

    await form.locator('button[type=submit]').click();

    const summary = form.locator('app-error-summary');
    await expect(summary).toBeFocused();
    await expect(summary.getByRole('link')).toHaveCount(6);
    await summary.getByRole('link').first().click();
    await expect(form.locator('input[name=name]')).toBeFocused();
    expect(await untranslated(page)).toEqual([]);

    await form.locator('input[name=name]').fill('Maya Cohen');
    await form.locator('input[name=email]').fill('maya@example.com');
    await form.locator('input[name=password]').fill('correct horse battery staple');
    await form.locator('select[name=city]').selectOption('haifa');
    await form.locator('#delivery-pickup').check();
    await form.locator('input[name=terms]').check();
    await expect(summary.getByRole('link')).toHaveCount(0);
    await expect(form.locator('input[name=locked]')).toBeDisabled();
    await form.locator('button[type=submit]').click();
    await expect(page.locator('app-toast-outlet')).toContainText(/\S/);
  });

  test(`a side panel opens from the side where reading starts (${language.code})`, async ({
    page,
  }) => {
    await preset(page, language.code, 'light');
    await openGallery(page, language.dir);

    await page.getByTestId('open-drawer').click();

    const panel = page.locator('ngb-offcanvas-panel');
    await expect(panel).toBeVisible();
    const width = page.viewportSize()!.width;
    await expect
      .poll(async () => {
        const box = (await panel.boundingBox())!;
        return Math.round(language.dir === 'ltr' ? box.x : width - (box.x + box.width));
      })
      .toBe(0);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.getByTestId('open-drawer')).toBeFocused();
  });
}

test('a sheet rises from the bottom of a phone and is centred on a tablet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGallery(page, 'ltr');
  const content = page.locator('.sheet-window .modal-content');

  await page.getByTestId('open-dialog').click();
  await expect
    .poll(async () => {
      const box = (await content.boundingBox())!;
      return [Math.round(box.x), Math.round(box.width), Math.round(box.y + box.height)];
    })
    .toEqual([0, 390, 844]);

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect
    .poll(async () => {
      const box = (await content.boundingBox())!;
      return Math.abs(box.y + box.height / 2 - 512) < 12 && box.width < 500;
    })
    .toBe(true);
});

for (const [width, height] of [
  [320, 568],
  [844, 390],
]) {
  test(`long content scrolls inside the dialog, which keeps its buttons (${width}x${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openGallery(page, 'ltr');

    await page.getByTestId('open-long').click();

    const dialog = page.getByRole('dialog');
    const body = dialog.locator('app-sheet-frame .body');
    await expect(body).toBeVisible();
    expect(await body.evaluate((b) => b.scrollHeight > b.clientHeight)).toBe(true);
    // The page behind does not scroll.
    await expect(page.locator('body')).toHaveClass(/modal-open/);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toContain('hidden');
    for (const button of await dialog.getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 0.95 });
    }
  });
}

test('a tap outside closes a dialog and returns the focus', async ({ page }) => {
  await openGallery(page, 'ltr');

  await page.getByTestId('open-dialog').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.click(10, 10);

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByTestId('open-dialog')).toBeFocused();
  await expect(page.locator('body')).not.toHaveClass(/modal-open/);
});

test('a form dialog keeps itself open until the form is valid', async ({ page }) => {
  await openGallery(page, 'ltr');
  await page.getByTestId('open-form').click();
  const dialog = page.getByRole('dialog');

  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.locator('.invalid-feedback')).toBeVisible();

  await dialog.locator('input').fill('Maya');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
});

test('a confirmation starts on the safe choice', async ({ page }) => {
  await openGallery(page, 'ltr');

  await page.getByTestId('open-confirm').click();
  await expect(page.locator('[data-choice=cancel]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('app-toast-outlet')).toContainText('Nothing was deleted.');

  await page.getByTestId('open-confirm').click();
  await page.locator('[data-choice=confirm]').click();
  await expect(page.locator('app-toast-outlet')).toContainText('You chose to delete.');
});

test('the preferences sheet changes language and theme at once', async ({ page }) => {
  await openGallery(page, 'ltr');
  await page.getByTestId('open-preferences').click();
  const dialog = page.getByRole('dialog');

  await dialog.locator('button[lang=ar]').click();
  await dialog.locator('[data-theme-choice=dark]').click();

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByTestId('gallery-title')).toHaveText('معرض المكوّنات');
});

test('a menu opens and closes with the keyboard', async ({ page }) => {
  await openGallery(page, 'ltr');
  const opener = page.getByTestId('open-menu');

  await opener.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByTestId('sample-menu');
  await expect(menu).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Escape');

  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
});

test('an error message stays until it is dismissed', async ({ page }) => {
  await openGallery(page, 'ltr');

  await page.getByTestId('toast-error').click();
  await page.getByTestId('toast-error').click();

  const toasts = page.locator('app-toast-outlet');
  await expect(toasts.getByText('Could not save.')).toHaveCount(1);
  await page.waitForTimeout(4500);
  await expect(toasts.getByText('Could not save.')).toBeVisible();
  await toasts.getByRole('button', { name: 'Close' }).click();
  await expect(toasts.getByText('Could not save.')).toBeHidden();
});

test('lists are tables on a desktop and cards on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openGallery(page, 'ltr');
  const list = page.locator('app-data-list');

  await expect(list.getByRole('table')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(list.getByRole('table')).toHaveCount(0);
  await expect(list.getByRole('listitem')).toHaveCount(3);
});

test('shows the complete approved navigation as samples only', async ({ page }) => {
  await openGallery(page, 'ltr');

  const admin = page.getByTestId('admin-shell-demo').locator('app-side-rail nav');
  await expect(admin.getByRole('button')).toHaveCount(8);
  await expect(admin.getByRole('link')).toHaveCount(0);
  await admin.getByRole('button', { name: 'Orders' }).click();
  await expect(admin.getByRole('button', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(GALLERY);
});

// Found by looking at the pictures: Bootstrap styles some short class names of its own.
test('the icon of a message has no highlight behind it', async ({ page }) => {
  await openGallery(page, 'ltr');

  for (const icon of await page.locator('app-notice > i').all()) {
    await expect(icon).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
});

test('a label on a list card is separated from its value', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGallery(page, 'ltr');

  const label = page.locator('app-data-list li .name').first();

  expect(await label.evaluate((e) => parseFloat(getComputedStyle(e).marginInlineEnd))).toBeGreaterThan(2);
});
