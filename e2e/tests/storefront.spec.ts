// PG-S01 and PG-S02 as a visitor without an account sees them.
import { APIRequestContext, expect } from '@playwright/test';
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

test('a large upload reaches a phone in the size its card needs', async ({ page, request }) => {
  const token = await adminToken(request);
  const { id: categoryId } = await post(request, token, 'admin/categories', {
    name: { en: unique('Sizes') },
  });
  const word = unique('Poster').replace(/\s/g, '');
  await publish(request, token, { name: word, categoryId, pictureSize: 2000 });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/products?q=${word}`);
  await ready(page, 'ltr');
  const card = page.locator('app-product-card img');
  await expect.poll(() => card.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('?w=320');
  await expect(card).toHaveAttribute('loading', 'eager');
  // Angular reports an oversized picture after the page has settled; any such warning fails the test.
  await page.waitForTimeout(3000);
});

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
  await expect(page.locator('app-stock-indicator').getByText('Out of stock')).toBeVisible();
  await expect(page.getByTestId('add-to-cart')).toBeDisabled();

  // An 800 px picture on a 390 px phone: the picture takes 85 % of the width (331 px). At one device pixel per
  // pixel the 480 px copy is enough, and it says how large it is; on a double-density screen (Safari's profile)
  // 662 px are needed, so the browser rightly takes the whole 800 px picture.
  const shown = page.locator('app-product-pictures img').first();
  const density = await page.evaluate(() => devicePixelRatio);
  if (density * 331 <= 480) {
    await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('?w=480');
  } else {
    await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/\/media\/[0-9a-f]+\.webp$/);
  }
  await expect(shown).toHaveAttribute('width', '800');
  await expect(shown).toHaveAttribute('height', '800');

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

/** A main category with 26 products of two brands, so that there is more than one page. */
async function shelf(request: APIRequestContext) {
  const token = await adminToken(request);
  const name = unique('Kitchen');
  const { id: categoryId } = await post(request, token, 'admin/categories', { name: { en: name } });
  const word = unique('Pan').replace(/\s/g, '');
  const brand = unique('Mitbach');
  const { id: brandId } = await post(request, token, 'admin/brands', { name: brand });
  for (let i = 1; i <= 26; i++) {
    await publish(request, token, {
      name: `${word} ${String(i).padStart(2, '0')}`,
      categoryId,
      brandId: i <= 3 ? brandId : null,
      price: i * 10,
      stock: i === 1 ? 0 : 5,
    });
  }
  return { word, brand };
}

test('filters, sort and pages are kept in the address and narrow the list', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const { word, brand } = await shelf(request);
  const names = page.locator('app-product-card h3');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/products?q=${word}`);
  await ready(page, 'ltr');
  await expect(page.getByText('Products: 26', { exact: true })).toBeVisible();
  await expect(names).toHaveCount(24);
  const first = await names.allTextContents();
  await page.locator('[data-page=next]').click();
  await expect(page).toHaveURL(/page=2/);
  await expect(names).toHaveCount(2);
  // Every match exactly once.
  expect(new Set([...first, ...(await names.allTextContents())]).size).toBe(26);

  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price_desc');
  await expect(page).not.toHaveURL(/page=/);
  await expect(names.first()).toHaveText(`${word} 26`);

  await page.getByTestId('open-filters').click();
  const dialog = page.getByRole('dialog', { name: 'Filters' });
  await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
  // The number is there before anything is touched.
  await expect(dialog.getByTestId('apply-filters')).toHaveText('Show products: 26');
  await dialog.getByRole('checkbox', { name: brand }).check();
  await dialog.getByRole('checkbox', { name: 'In stock only' }).check();
  await expect(dialog.getByTestId('apply-filters')).toHaveText('Show products: 2');
  await dialog.locator('#filter-min').fill('50');
  await dialog.locator('#filter-max').fill('10');
  await dialog.getByTestId('apply-filters').click();
  await expect(dialog.getByRole('alert')).toHaveText('The highest price is below the lowest.');
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
  await dialog.locator('#filter-min').fill('');
  await dialog.locator('#filter-max').fill('25');
  await dialog.getByTestId('apply-filters').click();

  await expect(dialog).toHaveCount(0);
  await expect(names).toHaveText([`${word} 02`]);
  await page.reload();
  await expect(names).toHaveText([`${word} 02`]);
  await page.getByRole('button', { name: /Remove filter: .?≤/ }).click();
  await expect(names).toHaveText([`${word} 03`, `${word} 02`]);
  await page.goBack();
  await expect(names).toHaveText([`${word} 02`]);

  // The same filters beside the list on a desktop.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByTestId('open-filters')).toHaveCount(0);
  const panel = page.getByRole('complementary', { name: 'Filters' });
  await expect(panel.getByRole('checkbox', { name: brand })).toBeChecked();
  await panel.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('Products: 26', { exact: true })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);
});

test('markup in a product name or description is shown as text and never run', async ({
  page,
  request,
}) => {
  const token = await adminToken(request);
  const { id: categoryId } = await post(request, token, 'admin/categories', {
    name: { en: unique('Odd') },
  });
  const name = `<img src=x onerror="window.injected=1"> ${unique('Cup')}`;
  const product = await publish(request, token, { name, categoryId });

  await page.goto(`/products/${product.slug}`);
  await ready(page, 'ltr');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.locator('main img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
  const reply = await request.get(`${API}/products/${product.slug}`, {
    ignoreHTTPSErrors: true,
  });
  expect(reply.headers()['content-security-policy']).toContain("script-src 'self';");
  expect(reply.headers()['x-content-type-options']).toBe('nosniff');
});
