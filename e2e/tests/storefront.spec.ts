// PG-S01 and PG-S02 as a visitor without an account sees them.
import { expect } from '@playwright/test';
import { API, adminToken, png, post, publish, unique, violations } from './catalog';
import { LANGUAGES, overflowing, preset, ready, test } from './support';

test('a guest finds a published product from the front page, and never a draft', async ({
  page,
  request,
}) => {
  const token = await adminToken(request);
  const category = unique('Ceramics');
  const { id: categoryId } = await post(request, token, 'admin/categories', {
    name: { en: category },
  });
  const word = unique('Jug').replace(/\s/g, '');
  const product = await publish(request, token, {
    name: `${word} tall`,
    categoryId,
    price: 89.9,
  });
  await post(request, token, 'admin/products', { name: { en: `${word} draft` }, categoryId });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page, 'ltr');
  await expect(page.getByRole('link', { name: product.name, exact: true })).toBeVisible();

  await page.getByRole('navigation', { name: 'Categories' }).getByText(category).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(category);
  await expect(page.getByText('Products: 1')).toBeVisible();
  await expect(page.locator('app-product-card')).toContainText('₪89.90');

  await page.goto('/');
  await page.getByRole('searchbox').fill(word);
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(`/products?q=${word}`);
  await expect(page.getByRole('link', { name: product.name, exact: true })).toBeVisible();
  await expect(page.getByText(`${word} draft`)).toHaveCount(0);

  await page.getByRole('searchbox').fill('nothing-like-this');
  await page.getByRole('searchbox').press('Enter');
  await expect(page.getByRole('heading', { name: 'Nothing matches' })).toBeVisible();

  // The store's contact details, from its settings (FR-SET-01).
  await expect(page.locator('footer address a[href^="mailto:"]')).toBeVisible();
});

for (const language of LANGUAGES) {
  test(`front page and product list: no detectable violations or overflow (${language.code})`, async ({
    page,
    request,
  }) => {
    const token = await adminToken(request);
    const { id: categoryId } = await post(request, token, 'admin/categories', {
      name: { en: unique('Longnamewithoutanyplacetobreakitatall') },
    });
    await publish(request, token, {
      name: unique('A-very-long-product-name-without-any-convenient-place-to-break'),
      categoryId,
      price: 9999999,
      stock: 0,
    });
    await preset(page, language.code, language.code === 'ar' ? 'dark' : 'light');
    await page.setViewportSize({ width: 320, height: 700 });

    for (const path of ['/', '/products']) {
      await page.goto(path);
      await ready(page, language.dir);
      await expect(page.locator('app-product-card').first()).toBeVisible();
      expect(await violations(page), path).toEqual([]);
      expect(await overflowing(page), path).toEqual([]);
    }
  });
}

test('the price and availability follow the chosen variant', async ({ page, request }) => {
  const token = await adminToken(request);
  const { id: categoryId } = await post(request, token, 'admin/categories', {
    name: { en: unique('Lighting') },
  });
  const product = await post<{ id: number; slug: string; rowVersion: string }>(
    request,
    token,
    'admin/products',
    {
      name: { en: unique('Floor lamp'), ar: 'مصباح أرضي' },
      description: { en: 'First line.\n<b>Not markup.</b>' },
      categoryId,
    },
  );
  const reply = await request.put(`${API}/admin/products/${product.id}/options`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      options: [
        {
          name: { en: 'Size' },
          values: [{ name: { en: 'Small' } }, { name: { en: 'Large' } }],
        },
      ],
      rowVersion: product.rowVersion,
    },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(200);
  const saved = (await reply.json()) as {
    rowVersion: string;
    options: { values: { id: number }[] }[];
  };
  const [small, large] = saved.options[0].values;
  for (const [value, price, stock] of [
    [small, 120, 3],
    [large, 180, 0],
  ] as const) {
    await post(request, token, `admin/products/${product.id}/variants`, {
      sku: unique('FL').replace(/\s/g, '-'),
      price,
      optionValueIds: [value.id],
      initialStock: stock,
    });
  }
  for (const colour of [[200, 80, 60], [60, 90, 200]] as const) {
    const upload = await request.post(`${API}/admin/products/${product.id}/images`, {
      headers: { Authorization: `Bearer ${token}` },
      multipart: {
        altEn: `Lamp ${colour[0]}`,
        file: { name: 'a.png', mimeType: 'image/png', buffer: png(800, 800, [...colour]) },
      },
      ignoreHTTPSErrors: true,
    });
    expect(upload.status()).toBe(201);
  }
  await post(request, token, `admin/products/${product.id}/status`, {
    status: 'Published',
    rowVersion: saved.rowVersion,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/products/${product.slug}`);
  await ready(page, 'ltr');
  await expect(page.locator('.price strong')).toHaveText('₪120.00');
  await expect(page.getByText('Only 3 left')).toBeVisible();
  await expect(page.locator('.description')).toContainText('<b>Not markup.</b>');

  await page.getByRole('group', { name: 'Size' }).getByRole('radio', { name: 'Large' }).check();
  await expect(page.locator('.price strong')).toHaveText('₪180.00');
  await expect(page.getByText('Out of stock')).toBeVisible();

  await expect(page.getByText('1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Show picture 2' }).click();
  await expect(page.getByText('2 of 2')).toBeVisible();
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);

  for (const language of LANGUAGES.slice(1)) {
    await preset(page, language.code, language.code === 'ar' ? 'dark' : 'light');
    await page.setViewportSize({ width: 320, height: 700 });
    await page.reload();
    await ready(page, language.dir);
    await expect(page.locator('.price strong')).toBeVisible();
    expect(await violations(page), language.code).toEqual([]);
    expect(await overflowing(page), language.code).toEqual([]);
  }
});

test('a product that is not on sale has no page', async ({ page, request, allow }) => {
  const token = await adminToken(request);
  const { id: categoryId } = await post(request, token, 'admin/categories', {
    name: { en: unique('Hidden') },
  });
  const draft = await post<{ slug: string }>(request, token, 'admin/products', {
    name: { en: unique('Secret chair') },
    categoryId,
  });
  allow(404, `/api/v1/products/${draft.slug}`);

  await page.goto(`/products/${draft.slug}`);

  await expect(page.getByRole('heading', { name: 'This product is not available' })).toBeVisible();
  await expect(page.getByText('Secret chair')).toHaveCount(0);
});
