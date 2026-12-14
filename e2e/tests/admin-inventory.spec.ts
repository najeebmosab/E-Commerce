// PG-A04: the stock list, the adjustment dialog and the movement history.
import { Locator, Page, expect } from '@playwright/test';
import { adminToken, signInAsAdmin, unique, violations } from './catalog';
import { adjustByApi, history, stocked } from './inventory';
import { LANGUAGES, THEMES, overflowing, preset, ready, test } from './support';

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1440, height: 900 };

/** The list, narrowed to one variant, and that variant's record (a card here, a row from 64em). */
async function find(page: Page, sku: string): Promise<Locator> {
  await page.locator('input[type=search]').fill(sku);
  await page.locator('input[type=search]').press('Enter');
  const record = page.locator('app-data-list li, app-data-list tbody tr').filter({ hasText: sku });
  await expect(record).toBeVisible();
  await expect(page.locator('app-data-list li, app-data-list tbody tr')).toHaveCount(1);
  return record;
}

/** Tabs forward until the element has the focus, as someone without a mouse would. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

/** Lets a dialog finish appearing, or contrast is measured half-way. */
async function dialog(page: Page): Promise<Locator> {
  const window = page.locator('ngb-modal-window');
  await expect(window).toHaveClass(/show/);
  await page.waitForTimeout(400);
  return window;
}

test('stock is added and removed with the keyboard alone, and the history explains it', async ({
  page,
  request,
}) => {
  const token = await adminToken(request);
  const variant = await stocked(request, token, 7);
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page);
  // Reached through the navigation, not only by its address.
  await page.locator('app-tab-bar a[href="/admin/inventory"]').click();
  await ready(page, 'ltr');
  const record = await find(page, variant.sku);
  const adjust = record.locator('[data-action=adjust]');
  const change = page.locator('#adjust-change');
  const note = page.locator('#adjust-note');
  const save = page.getByTestId('save-adjustment');

  for (const [typed, after, reason] of [
    ['+10', '17', 'Delivery from the supplier'],
    ['-3', '14', 'Broken in the store'],
  ]) {
    await adjust.focus();
    await page.keyboard.press('Enter');
    await dialog(page);
    await tabTo(page, change);
    await page.keyboard.type(typed);
    await expect(page.getByTestId('new-quantity')).toHaveText(after);
    await tabTo(page, note);
    await page.keyboard.type(reason);
    await tabTo(page, save);
    await page.keyboard.press('Enter');
    await expect(page.locator('ngb-modal-window')).toHaveCount(0);
    await expect(record.locator('.value, td.value')).toContainText(after);
    // The focus is back on the button that opened the dialog.
    await expect(adjust).toBeFocused();
  }

  await record.locator('[data-action=history]').focus();
  await page.keyboard.press('Enter');
  const window = await dialog(page);
  const lines = window.locator('ol li');
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toContainText('−3');
  await expect(lines.nth(0)).toContainText('Broken in the store');
  await expect(lines.nth(0)).toContainText('14');
  await expect(lines.nth(1)).toContainText('+10');
  await expect(lines.nth(2)).toContainText('Opening stock');
  await page.keyboard.press('Escape');
  await expect(page.locator('ngb-modal-window')).toHaveCount(0);
});

test('a change below zero or without a reason is refused, also when the stock changed meanwhile', async ({
  page,
  request,
  allow,
}) => {
  const token = await adminToken(request);
  const variant = await stocked(request, token, 4);
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, '/admin/inventory');
  await ready(page, 'ltr');
  const record = await find(page, variant.sku);
  await record.locator('[data-action=adjust]').click();
  const window = await dialog(page);
  const save = page.getByTestId('save-adjustment');

  await page.locator('#adjust-change').fill('-5');
  await save.click();
  await expect(window).toContainText('Stock cannot go below 0.');
  await expect(window.locator('#adjust-note-error')).toBeVisible();
  await page.locator('#adjust-change').fill('1.5');
  await expect(window).toContainText('Enter a whole number other than 0');
  expect(await history(request, token, variant.variantId)).toHaveLength(1);

  // Another administrator takes three: the server refuses, and the dialog shows what is left.
  await adjustByApi(request, token, variant.variantId, -3);
  allow(409, '/adjustments');
  await page.locator('#adjust-change').fill('-4');
  await page.locator('#adjust-note').fill('Damaged in the store room');
  await save.click();
  await expect(window.getByRole('alert')).toContainText('The stock changed in the meantime');
  await expect(page.getByTestId('current-quantity')).toHaveText('1');
  await window.getByRole('button', { name: 'Cancel' }).click();
  await expect(record.locator('.value, td.value')).toContainText('1');
  expect(await history(request, token, variant.variantId)).toHaveLength(2);
});

test('a request whose answer is lost, sent again, changes the stock once', async ({
  page,
  request,
  problems,
}) => {
  const token = await adminToken(request);
  const variant = await stocked(request, token, 5);
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, '/admin/inventory');
  await ready(page, 'ltr');
  const record = await find(page, variant.sku);
  await record.locator('[data-action=adjust]').click();
  const window = await dialog(page);

  // The server receives and saves the first request; the browser never hears back.
  const keys: string[] = [];
  let lose = true;
  await page.route('**/adjustments', async (route) => {
    keys.push((route.request().postDataJSON() as { clientRequestId: string }).clientRequestId);
    if (!lose) {
      return route.continue();
    }
    lose = false;
    await route.fetch();
    await route.abort('connectionreset');
  });
  await page.locator('#adjust-change').fill('+2');
  await page.locator('#adjust-note').fill('Found two more');
  await page.getByTestId('save-adjustment').click();
  await expect(window.getByRole('alert').first()).toBeVisible();
  await page.getByTestId('save-adjustment').click();
  await expect(page.locator('ngb-modal-window')).toHaveCount(0);

  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
  await expect(record.locator('.value, td.value')).toContainText('7');
  expect((await history(request, token, variant.variantId)).map((m) => m.quantityChange)).toEqual([
    2, 5,
  ]);
  // The connection was reset on purpose; anything else still fails the test.
  problems.splice(
    0,
    problems.length,
    ...problems.filter((p) => !p.includes('ERR_CONNECTION_RESET')),
  );
});

test('a changed entry sent after a lost answer is refused, and only the first is applied', async ({
  page,
  request,
  allow,
  problems,
}) => {
  const token = await adminToken(request);
  const variant = await stocked(request, token, 5);
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, '/admin/inventory');
  await ready(page, 'ltr');
  const record = await find(page, variant.sku);
  await record.locator('[data-action=adjust]').click();
  const window = await dialog(page);

  const keys: string[] = [];
  let lose = true;
  await page.route('**/adjustments', async (route) => {
    keys.push((route.request().postDataJSON() as { clientRequestId: string }).clientRequestId);
    if (!lose) {
      return route.continue();
    }
    lose = false;
    await route.fetch();
    await route.abort('connectionreset');
  });
  const save = page.getByTestId('save-adjustment');
  await page.locator('#adjust-change').fill('+2');
  await page.locator('#adjust-note').fill('Found two more');
  await save.click();
  await expect(window.getByRole('alert').first()).toBeVisible();

  allow(422, '/adjustments');
  await page.locator('#adjust-change').fill('+3');
  const refused = page.waitForResponse((r) => r.url().endsWith('/adjustments'));
  await save.click();
  const answer = await refused;
  expect(answer.status()).toBe(422);
  expect(((await answer.json()) as { code: string }).code).toBe('idempotency_key_reused');
  await expect(window.getByRole('alert')).toContainText('this change was not applied');
  await expect(save).toBeDisabled();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
  expect((await history(request, token, variant.variantId)).map((m) => m.quantityChange)).toEqual([
    2, 5,
  ]);

  await window.locator('button[type=button]').filter({ hasText: 'Close' }).click();
  await expect(record.locator('.value, td.value')).toContainText('7');
  // The connection was reset on purpose; anything else still fails the test.
  problems.splice(
    0,
    problems.length,
    ...problems.filter((p) => !p.includes('ERR_CONNECTION_RESET')),
  );
});

for (const language of LANGUAGES) {
  for (const theme of THEMES) {
    test(`inventory: no detectable violations or overflow (${language.code} ${theme})`, async ({
      page,
      request,
    }) => {
      const token = await adminToken(request);
      const variant = await stocked(request, token, 3, {
        en: unique('Stoneware serving bowl with a very long descriptive name'),
        ar: unique('وعاء تقديم خزفي باسم وصفي طويل جدا'),
        he: unique('קערת הגשה מקרמיקה עם שם תיאורי ארוך מאוד'),
      });
      await adjustByApi(
        request,
        token,
        variant.variantId,
        1,
        'A reason long enough to wrap onto a second line',
      );
      await signInAsAdmin(page);
      await preset(page, language.code, theme);
      await page.setViewportSize(PHONE);
      await page.goto('/admin/inventory');
      await ready(page, language.dir);
      const record = await find(page, variant.sku);

      for (const size of [{ width: 320, height: 700 }, PHONE, TABLET, DESKTOP]) {
        await page.setViewportSize(size);
        await expect(record).toBeVisible();
        expect(await overflowing(page), `list at ${size.width}`).toEqual([]);
      }
      expect(await violations(page), 'table').toEqual([]);
      await page.setViewportSize(PHONE);
      expect(await violations(page), 'cards').toEqual([]);

      for (const action of ['adjust', 'history']) {
        await record.locator(`[data-action=${action}]`).click();
        await dialog(page);
        if (action === 'adjust') {
          await page.locator('#adjust-change').fill('-9');
          await page.getByTestId('save-adjustment').click();
          await expect(page.locator('ngb-modal-window .invalid-feedback').first()).toBeVisible();
        } else {
          await expect(page.locator('ngb-modal-window ol li')).toHaveCount(2);
        }
        expect(await violations(page), action).toEqual([]);
        for (const size of [{ width: 320, height: 568 }, PHONE, DESKTOP]) {
          await page.setViewportSize(size);
          expect(await overflowing(page), `${action} at ${size.width}`).toEqual([]);
        }
        await page.setViewportSize(PHONE);
        await page.keyboard.press('Escape');
        await expect(page.locator('ngb-modal-window')).toHaveCount(0);
      }
    });
  }
}

test('when an adjusted variant leaves the filtered list, the focus goes to the heading', async ({
  page,
  request,
}) => {
  const token = await adminToken(request);
  const variant = await stocked(request, token, 2);
  await page.setViewportSize(DESKTOP);
  await signInAsAdmin(page, '/admin/inventory');
  await ready(page, 'ltr');
  await page.getByRole('button', { name: /^Low stock/ }).click();
  const record = await find(page, variant.sku);

  await record.locator('[data-action=adjust]').click();
  await dialog(page);
  await page.locator('#adjust-change').fill('+20');
  await page.locator('#adjust-note').fill('Restocked');
  await page.getByTestId('save-adjustment').click();

  await expect(page.getByText('Nothing matches your search')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});
