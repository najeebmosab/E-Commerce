// PG-A03: managing categories.
import { Page, expect } from '@playwright/test';
import { adminToken, post, signInAsAdmin, unique, violations } from './catalog';
import { LANGUAGES, THEMES, overflowing, preset, ready, test } from './support';

const PHONE = { width: 390, height: 844 };

/** Moves with Tab until the wanted element has the focus, as someone without a mouse would. */
async function tabTo(page: Page, selector: string): Promise<void> {
  for (let presses = 0; presses < 60; presses++) {
    if (await page.locator(selector).evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`Never reached ${selector}`);
}

test('a category and a subcategory are created and deleted by keyboard alone', async ({ page }) => {
  const main = unique('Lighting');
  const sub = unique('Lamps');
  await signInAsAdmin(page, '/admin/categories');
  await ready(page, 'ltr');
  const dialog = page.getByRole('dialog');

  await tabTo(page, '[data-testid=add-category]');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await tabTo(page, '#category-name-en');
  await page.keyboard.type(main);
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByText(main, { exact: true })).toBeVisible();

  await tabTo(page, '[data-testid=add-category]');
  await page.keyboard.press('Enter');
  await tabTo(page, '#category-name-en');
  await page.keyboard.type(sub);
  await tabTo(page, '#category-parent');
  await page.locator('#category-parent').selectOption({ label: main });
  await tabTo(page, 'button[form=category-form]');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();

  // A category with a subcategory explains why it cannot go.
  await page.getByRole('button', { name: `Delete ${main}` }).press('Enter');
  await expect(dialog).toContainText('cannot be deleted');
  await expect(dialog).toContainText('Subcategories: 1');
  await page.keyboard.press('Escape');

  for (const name of [sub, main]) {
    await page.getByRole('button', { name: `Delete ${name}` }).press('Enter');
    await dialog.locator('[data-choice=confirm]').press('Enter');
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  }
});

test('a duplicate name is explained under the field, and nothing is lost', async ({
  page,
  request,
  allow,
}) => {
  const name = unique('Decor');
  await post(request, await adminToken(request), 'admin/categories', { name: { en: name } });
  await signInAsAdmin(page, '/admin/categories');
  await ready(page, 'ltr');
  allow(409, '/api/v1/admin/categories');

  await page.getByTestId('add-category').click();
  await page.locator('#category-name-en').fill(name);
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.locator('#category-name-en-error')).toHaveText('This name is already used.');
  await expect(page.locator('#category-name-en')).toHaveValue(name);
  await expect(page.locator('#category-name-en')).toBeFocused();
});

for (const language of LANGUAGES) {
  for (const theme of THEMES) {
    test(`categories: no detectable violations or overflow (${language.code} ${theme})`, async ({
      page,
      request,
    }) => {
      const token = await adminToken(request);
      const main = await post(request, token, 'admin/categories', {
        name: { en: unique('Tableware'), ar: unique('أدوات المائدة'), he: unique('כלי שולחן') },
      });
      await post(request, token, 'admin/categories', {
        name: { en: unique('Bowls') },
        parentId: main.id,
      });
      // One navigation after the other: a reload that cancels a session refresh would rotate it twice.
      await signInAsAdmin(page);
      await preset(page, language.code, theme);
      await page.setViewportSize(PHONE);
      await page.goto('/admin/categories');
      await ready(page, language.dir);
      await expect(page.locator('.tree-row').first()).toBeVisible();
      expect(await violations(page)).toEqual([]);

      await page.setViewportSize({ width: 320, height: 700 });
      expect(await overflowing(page)).toEqual([]);
      await page.getByTestId('add-category').click();
      await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
      await page.waitForTimeout(400); // let the fade finish, or contrast is measured half-way
      expect(await violations(page)).toEqual([]);
      expect(await overflowing(page)).toEqual([]);
      // Each translation is typed in its own direction, whatever the page uses.
      await expect(page.locator('#category-name-en').locator('..')).toHaveAttribute('dir', 'ltr');
      await expect(page.locator('#category-name-ar').locator('..')).toHaveAttribute('dir', 'rtl');
    });
  }
}
