import { expect } from '@playwright/test';
import { LANGUAGES, overflowing, preset, ready, test } from './support';
import { adminToken, post, publish, signInAsAdmin, unique, violations } from './catalog';

// The narrowest supported phone, in the dark theme: where right-to-left and long words break first.
for (const { code, dir } of LANGUAGES.filter((language) => language.dir === 'rtl')) {
  test(`${code}: the catalog screens fit a small phone and pass accessibility checks`, async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const token = await adminToken(request);
    const names = { en: unique('Lighting'), ar: unique('إنارة'), he: unique('תאורה') };
    const { id: categoryId } = await post(request, token, 'admin/categories', { name: names });
    const product = await publish(request, token, { name: unique('Lamp'), categoryId });
    await page.setViewportSize({ width: 320, height: 700 });
    await signInAsAdmin(page);
    await preset(page, code, 'dark');

    const check = async (path: string) => {
      await page.goto(path);
      await ready(page, dir);
      await expect(page.locator('app-skeleton')).toHaveCount(0);
      expect(await violations(page), path).toEqual([]);
      expect(await overflowing(page), path).toEqual([]);
      // A key that has no text shows as itself.
      await expect(page.locator('body')).not.toContainText(/(admin|storefront|common)\.[a-z]/);
    };

    await check('/');
    await check('/products');
    await page.getByTestId('open-filters').click();
    await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
    expect(await violations(page), 'filters').toEqual([]);
    expect(await overflowing(page), 'filters').toEqual([]);
    await check(`/products/${product.slug}`);
    await check('/admin/categories');
    await expect(page.getByText(names[code as 'ar' | 'he'])).toBeVisible();
    await check('/admin/products');
    await check(`/admin/products/${product.id}`);
    await check('/admin/products/new');
  });
}
