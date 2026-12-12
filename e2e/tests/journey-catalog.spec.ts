// E2E-04: the administrator creates a product with variants and a picture, publishes it, a visitor finds it.
import { expect } from '@playwright/test';
import { adminToken, png, post, signInAsAdmin, unique, violations } from './catalog';
import { overflowing, ready, test } from './support';

test('a product made by the administrator is found and read by a visitor', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const category = unique('Ceramics');
  await post(request, await adminToken(request), 'admin/categories', { name: { en: category } });
  const word = unique('Jug').replace(/\s/g, '');
  const sku = word.toUpperCase();
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAsAdmin(page, '/admin/products/new');
  await ready(page, 'ltr');

  await page.locator('#product-name-en').fill(`${word} water jug`);
  await page.locator('#product-category').selectOption({ label: category });
  await page.locator('#product-description-en').fill('A stoneware jug for the table.');
  await page.getByTestId('save-product').click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/);

  const dialog = page.getByRole('dialog');
  await page.getByTestId('edit-options').click();
  await page.getByTestId('add-option').click();
  await page.locator('#option-0-en').fill('Size');
  await page.locator('#value-0-0-en').fill('Half litre');
  await dialog.getByRole('button', { name: 'Add value' }).click();
  await page.locator('#value-0-1-en').fill('One litre');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);

  for (const [value, code, price, stock] of [
    ['Half litre', `${sku}-S`, '80', '3'],
    ['One litre', `${sku}-L`, '120', '0'],
  ]) {
    await page.getByTestId('add-variant').click();
    await page.locator('#variant-option-0').selectOption({ label: value });
    await page.locator('#variant-sku').fill(code);
    await page.locator('#variant-price').fill(price);
    await page.locator('#variant-stock').fill(stock);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
  }

  await page.getByTestId('add-image').click();
  await page.locator('#image-alt-en').fill('A grey jug');
  await page
    .locator('#image-file')
    .setInputFiles({ name: 'jug.png', mimeType: 'image/png', buffer: png(800, 800) });
  await dialog.getByRole('button', { name: 'Upload' }).click();
  await expect(dialog).toHaveCount(0);

  await page.locator('#product-status').selectOption('Published');
  const published = page.waitForResponse((reply) => reply.url().endsWith('/status'));
  await page.getByTestId('save-product').click();
  expect((await published).status()).toBe(200);

  // A visitor: no session.
  await page.context().clearCookies();
  await page.goto('/');
  await ready(page, 'ltr');
  await page.getByRole('searchbox').fill(word);
  await page.getByRole('searchbox').press('Enter');
  await expect(page.getByText('Products: 1')).toBeVisible();
  await page.getByRole('link', { name: `${word} water jug` }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${word} water jug`);
  await expect(page.getByRole('img', { name: 'A grey jug' }).first()).toBeVisible();
  await expect(page.getByText(`${sku}-S`)).toBeVisible();
  await expect(page.locator('main')).toContainText('80.00');
  await page.getByRole('radio', { name: 'One litre' }).check();
  await expect(page.locator('main')).toContainText('120.00');
  await expect(page.locator('main')).toContainText('Out of stock');
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
});
