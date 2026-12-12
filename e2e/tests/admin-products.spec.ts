// PG-A02: the product editor.
import { expect } from '@playwright/test';
import { adminToken, post, signInAsAdmin, unique, violations } from './catalog';
import { LANGUAGES, overflowing, preset, ready, test } from './support';

const PHONE = { width: 390, height: 844 };

test('a product is created, refused publication without a picture, archived and restored', async ({
  page,
  request,
  allow,
}) => {
  const category = unique('Lighting');
  await post(request, await adminToken(request), 'admin/categories', { name: { en: category } });
  const name = unique('Dome lamp');
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, '/admin/products');
  await ready(page, 'ltr');
  await page.getByTestId('add-product').click();

  // Nothing filled in: the summary takes the focus and names what is missing.
  await page.getByTestId('save-product').click();
  await expect(page.locator('app-error-summary')).toBeFocused();
  await expect(page.locator('app-error-summary a')).toHaveCount(2);

  await page.locator('#product-name-en').fill(name);
  await page.locator('#product-name-ar').fill('مصباح');
  await page.locator('#product-category').selectOption({ label: category });
  await page.locator('#product-description-en').fill('A <b>plain</b> text.');
  await page.getByTestId('save-product').click();

  await expect(page).toHaveURL(/\/admin\/products\/\d+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit product');
  await expect(page.locator('#product-description-en')).toHaveValue('A <b>plain</b> text.');

  allow(422, '/status');
  await page.locator('#product-status').selectOption('Published');
  await page.getByTestId('save-product').click();
  await expect(page.getByRole('alert')).toContainText('A published product needs');

  await page.locator('#product-status').selectOption('Archived');
  await page.getByTestId('save-product').click();
  await page.locator('[data-choice=confirm]').click();
  await expect(page.locator('#product-status')).toHaveValue('Archived');
  // An archived product can only go back to being a draft.
  await expect(page.locator('#product-status option')).toHaveText(['Archived', 'Draft']);
  await page.locator('#product-status').selectOption('Draft');
  await page.getByTestId('save-product').click();
  await expect(page.locator('#product-status')).toHaveValue('Draft');
  await expect(page.locator('#product-status option')).toHaveText(['Draft', 'Published', 'Archived']);
});

test('an outdated form is not saved over newer work', async ({ page, request, allow }) => {
  const token = await adminToken(request);
  const category = await post(request, token, 'admin/categories', { name: { en: unique('Tables') } });
  const product = await post<{ id: number; rowVersion: string }>(request, token, 'admin/products', {
    name: { en: unique('Stool') },
    categoryId: category.id,
  });
  await signInAsAdmin(page, `/admin/products/${product.id}`);
  await ready(page, 'ltr');
  await expect(page.locator('#product-name-en')).toHaveValue(/Stool/);

  const reply = await request.put(`https://localhost:7080/api/v1/admin/products/${product.id}`, {
    data: { name: { en: 'Changed elsewhere' }, categoryId: category.id, rowVersion: product.rowVersion },
    headers: { Authorization: `Bearer ${token}` },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(200);
  allow(409, '/api/v1/admin/products/');
  await page.locator('#product-name-en').fill('My own change');
  await page.getByTestId('save-product').click();

  await expect(page.getByRole('alert')).toContainText('Someone else changed this');
  await page.getByRole('button', { name: 'Load the current version' }).click();
  await expect(page.locator('#product-name-en')).toHaveValue('Changed elsewhere');
});

for (const language of LANGUAGES) {
  test(`product editor: no detectable violations or overflow (${language.code})`, async ({
    page,
    request,
  }) => {
    const token = await adminToken(request);
    const category = await post(request, token, 'admin/categories', {
      name: { en: unique('Chairs') },
    });
    const product = await post(request, token, 'admin/products', {
      name: { en: unique('A-very-long-product-name-without-any-convenient-place-to-break') },
      categoryId: category.id,
    });
    await signInAsAdmin(page);
    await preset(page, language.code, language.code === 'ar' ? 'dark' : 'light');
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`/admin/products/${product.id}`);
    await ready(page, language.dir);
    await expect(page.locator('#product-status')).toBeVisible();

    expect(await violations(page)).toEqual([]);
    expect(await overflowing(page)).toEqual([]);
  });
}
