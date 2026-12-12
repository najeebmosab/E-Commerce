// PG-S01 and PG-S02 as a visitor without an account sees them.
import { expect } from '@playwright/test';
import { adminToken, post, publish, unique, violations } from './catalog';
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
