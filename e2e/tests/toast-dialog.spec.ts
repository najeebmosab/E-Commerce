// VR-003: a message that appears while a dialog or side panel is open.
import AxeBuilder from '@axe-core/playwright';
import { Locator, Page, expect } from '@playwright/test';
import { LANGUAGES, THEMES, openGallery, overflowing, preset, test } from './support';

const inDialog = (page: Page) => page.locator('app-dialog-toasts').getByTestId('toast');
const onPage = (page: Page) => page.locator('app-toast-outlet').getByTestId('toast');

async function covers(a: Locator, b: Locator): Promise<boolean> {
  const [x, y] = [(await a.boundingBox())!, (await b.boundingBox())!];
  return (
    x.x < y.x + y.width - 1 &&
    y.x < x.x + x.width - 1 &&
    x.y < y.y + y.height - 1 &&
    y.y < x.y + x.height - 1
  );
}

const SIZES = [
  { name: '320', width: 320, height: 568 },
  { name: '390', width: 390, height: 844 },
  { name: 'phone landscape', width: 844, height: 390 },
  { name: 'desktop', width: 1440, height: 900 },
];

for (const { code, dir } of LANGUAGES) {
  for (const theme of THEMES) {
    for (const size of SIZES) {
      test(`${code} ${theme} ${size.name}: a message in a dialog covers none of its controls`, async ({
        page,
      }) => {
        await page.setViewportSize(size);
        await preset(page, code, theme);
        await openGallery(page, dir);
        await page.getByTestId('open-dialog').click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();

        await page.getByTestId('sheet-toast').click();

        await expect(inDialog(page)).toBeVisible();
        await expect(onPage(page)).toHaveCount(0);
        const toast = inDialog(page);
        for (const control of await dialog.locator('.head button, .actions button').all()) {
          await expect(control).toBeInViewport({ ratio: 1 });
          expect(await covers(toast, control)).toBe(false);
        }
        expect(await overflowing(page)).toEqual([]);
      });
    }
  }
}

test('the message is inside the dialog for assistive technology and the keyboard', async ({
  page,
}) => {
  await openGallery(page, 'ltr');
  await page.getByTestId('open-dialog').click();
  const dialog = page.getByRole('dialog');
  const trigger = page.getByTestId('sheet-toast');
  await trigger.focus();
  await page.keyboard.press('Enter');

  // Nothing took the focus away from what was pressed.
  await expect(trigger).toBeFocused();
  const region = dialog.locator('app-dialog-toasts [aria-live=assertive]');
  await expect(region).toContainText('Could not save.');
  expect(await region.evaluate((element) => element.closest('[aria-hidden=true]'))).toBeNull();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);

  // Tab reaches the message's button and stays in the dialog.
  const close = dialog.locator('app-dialog-toasts button.close');
  let reached = false;
  for (let press = 0; press < 8; press++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    reached ||= await close.evaluate((element) => element === document.activeElement);
  }
  expect(reached).toBe(true);

  await close.focus();
  await page.keyboard.press('Enter');
  await expect(inDialog(page)).toHaveCount(0);
  await page.keyboard.press('Tab');
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
});

test('a message is neither lost nor doubled when the dialog opens and closes', async ({ page }) => {
  await openGallery(page, 'ltr');
  await page.getByTestId('toast-error').click();
  await expect(onPage(page)).toHaveCount(1);

  await page.getByTestId('open-dialog').click();
  await expect(inDialog(page)).toHaveCount(1);
  await expect(onPage(page)).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(onPage(page)).toHaveCount(1);
  await expect(page.locator('[data-testid=toast]')).toHaveCount(1);
});

test('a side panel shows the message inside itself', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGallery(page, 'ltr');
  await page.getByTestId('open-drawer').click();
  await page.getByTestId('drawer-toast').click();

  await expect(inDialog(page)).toBeVisible();
  await expect(onPage(page)).toHaveCount(0);
  expect(await covers(inDialog(page), page.getByTestId('drawer-toast'))).toBe(false);
});

test('on a short screen with three messages the actions stay usable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openGallery(page, 'ltr');
  await page.getByRole('button', { name: 'Show success' }).click();
  await page.getByTestId('toast-error').click();
  await page.getByTestId('open-dialog').click();
  await page.getByTestId('sheet-toast').click();

  const action = page.getByRole('dialog').locator('.actions button');
  await expect(action).toBeInViewport({ ratio: 1 });
  await action.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
