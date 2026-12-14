// PG-A02: the product editor.
import { expect } from '@playwright/test';
import { API, adminToken, png, post, publish, signInAsAdmin, unique, violations } from './catalog';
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

test('options and variants: stock is set once, a SKU is refused twice and options freeze', async ({
  page,
  request,
  allow,
}) => {
  const token = await adminToken(request);
  const category = await post(request, token, 'admin/categories', { name: { en: unique('Seats') } });
  const product = await post(request, token, 'admin/products', {
    name: { en: unique('Bench') },
    categoryId: category.id,
  });
  const sku = unique('BEN').replace(/\s/g, '-');
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, `/admin/products/${product.id}`);
  await ready(page, 'ltr');
  const dialog = page.getByRole('dialog');

  await page.getByTestId('edit-options').click();
  await page.getByTestId('add-option').click();
  await page.locator('#option-0-en').fill('Size');
  await page.locator('#value-0-0-en').fill('Small');
  await dialog.getByRole('button', { name: 'Add value' }).click();
  await page.locator('#value-0-1-en').fill('small');
  allow(400, '/options');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#value-0-1-en-error')).toBeVisible();
  await page.locator('#value-0-1-en').fill('Large');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);

  const addVariant = async (value: string, code: string) => {
    await page.getByTestId('add-variant').click();
    await page.locator('#variant-option-0').selectOption({ label: value });
    await page.locator('#variant-sku').fill(code);
    await page.locator('#variant-price').fill('149.90');
    await page.locator('#variant-stock').fill('4');
    await dialog.getByRole('button', { name: 'Save' }).click();
  };
  await addVariant('Small', sku);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Stock: 4')).toBeVisible();

  allow(409, '/variants');
  await addVariant('Large', sku.toLowerCase());
  await expect(page.locator('#variant-sku-error')).toHaveText('This SKU is already used.');
  await page.waitForTimeout(400);
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // Stock cannot be typed again, and the price can.
  await page.getByRole('button', { name: `Edit ${sku}` }).click();
  await expect(page.locator('#variant-stock')).toHaveCount(0);
  await page.locator('#variant-price').fill('0');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#variant-price-error')).toBeVisible();
  await page.locator('#variant-price').fill('120');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByTestId('edit-options').click();
  await expect(dialog).toContainText('options are fixed');
  await expect(page.getByTestId('add-option')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Remove value 1' })).toBeDisabled();
  await page.waitForTimeout(400);
  expect(await violations(page)).toEqual([]);
});

test('pictures: bad files are refused, a real one is stored and the product is published', async ({
  page,
  request,
  allow,
}) => {
  const token = await adminToken(request);
  const category = await post(request, token, 'admin/categories', { name: { en: unique('Decor') } });
  const product = await post<{ id: number }>(request, token, 'admin/products', {
    name: { en: unique('Vase') },
    categoryId: category.id,
  });
  await post(request, token, `admin/products/${product.id}/variants`, {
    sku: unique('VAS').replace(/\s/g, '-'),
    price: 45,
    optionValueIds: [],
    initialStock: 2,
  });
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, `/admin/products/${product.id}`);
  await ready(page, 'ltr');
  const dialog = page.getByRole('dialog');
  const file = (name: string, mimeType: string, buffer: Buffer) =>
    page.locator('#image-file').setInputFiles({ name, mimeType, buffer });
  const upload = dialog.getByRole('button', { name: 'Upload' });

  await page.getByTestId('add-image').click();
  await page.locator('#image-alt-en').fill('A blue vase');
  await file('notes.txt', 'text/plain', Buffer.from('hello'));
  await expect(page.locator('#image-file-error')).toHaveText('Only JPEG, PNG or WebP images can be uploaded.');
  await file('huge.png', 'image/png', Buffer.alloc(5 * 1024 * 1024 + 1));
  await upload.click();
  await expect(page.locator('#image-file-error')).toContainText('5 MB');

  // Looks like a picture by name and type, and is not one: the server decides.
  allow(422, '/images');
  await file('broken.png', 'image/png', png(200, 200).subarray(0, 60));
  await upload.click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await page.waitForTimeout(400);
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);

  await file('vase.png', 'image/png', png(2000, 1000));
  await upload.click();
  await expect(dialog).toHaveCount(0);
  const picture = page.getByRole('img', { name: 'A blue vase' });
  await expect(picture).toBeVisible();
  // The administration shows a small copy; the stored picture keeps its 1600 px.
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(320);
  const stored = await picture.evaluate(async (img: HTMLImageElement) => {
    const original = new Image();
    original.src = img.src.split('?')[0];
    await original.decode();
    return original.naturalWidth;
  });
  expect(stored).toBe(1600);

  await page.locator('#product-status').selectOption('Published');
  await page.getByTestId('save-product').click();
  await expect(page.locator('#product-status option')).toHaveText(['Published', 'Draft', 'Archived']);
  expect(await violations(page)).toEqual([]);

  allow(422, '/images/');
  await page.getByRole('button', { name: 'Delete A blue vase' }).click();
  await page.locator('[data-choice=confirm]').click();
  await expect(page.getByText('A published product needs').first()).toBeVisible();
  await expect(picture).toBeVisible();
});

test('the real server cuts off an oversized upload', async ({ request }) => {
  const reply = await request.post(`${API}/admin/products/1/images`, {
    headers: { Authorization: `Bearer ${await adminToken(request)}` },
    multipart: {
      altEn: 'x',
      file: { name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(6 * 1024 * 1024) },
    },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(413);
  expect(((await reply.json()) as { code: string }).code).toBe('file_too_large');
});

test('the product list searches by name or SKU and filters by status', async ({
  page,
  request,
}) => {
  const token = await adminToken(request);
  const { id: categoryId } = await post(request, token, 'admin/categories', {
    name: { en: unique('Storage') },
  });
  const word = unique('Crate').replace(/\s/g, '');
  await post(request, token, 'admin/products', { name: { en: `${word} draft` }, categoryId });
  const onSale = await publish(request, token, { name: `${word} sold`, categoryId, stock: 7 });
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page, '/admin/products');
  await ready(page, 'ltr');

  await page.getByRole('searchbox').fill(word);
  await page.getByRole('searchbox').press('Enter');
  const rows = page.locator('app-data-list li');
  await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: /Published/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`${word} sold`);
  await expect(rows.first()).toContainText('7');
  // S4-07: the edit button has a column of its own, beside the details and never on a line by itself.
  const button = (await rows.first().getByRole('link', { name: /^Edit / }).boundingBox())!;
  const details = await rows.first().evaluate((row) =>
    [...row.querySelectorAll(':scope > div:not(.actions)')].map((cell) => {
      const box = cell.getBoundingClientRect();
      return { right: box.right, bottom: box.bottom };
    }),
  );
  expect(Math.max(...details.map((cell) => cell.right))).toBeLessThanOrEqual(button.x + 1);
  expect(button.y).toBeLessThan(Math.max(...details.map((cell) => cell.bottom)));
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);

  const sku = (await rows.first().locator('small').textContent())!.trim();
  await page.getByRole('button', { name: /All/ }).click();
  await page.getByRole('searchbox').fill(sku);
  await page.getByRole('searchbox').press('Enter');
  await expect(rows).toHaveCount(1);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('app-data-list table')).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole('link', { name: `Edit ${onSale.name}` }).click();
  await expect(page).toHaveURL(`/admin/products/${onSale.id}`);
});
