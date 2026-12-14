import { Page, expect } from '@playwright/test';
import { register } from './accounts';
import { violations } from './catalog';
import { addToCart, onSale } from './shop';
import { LANGUAGES, THEMES, expectStylesheet, overflowing, preset, test } from './support';

const WIDTHS = [320, 390, 768, 1440];

async function fits(page: Page, what: string): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => overflowing(page), `${what} at ${width}`).toEqual([]);
  }
}

for (const { code, dir } of LANGUAGES) {
  for (const theme of THEMES) {
    test(`product, cart and addresses fit and pass the checks in ${code}, ${theme}`, async ({
      page,
      request,
    }) => {
      const product = await onSale(request, { stock: 3 });
      await preset(page, code, theme);
      await register(page);
      await page.evaluate(() => document.fonts.ready);

      await page.goto(`/products/${product.slug}`);
      await expectStylesheet(page, dir);
      await page.getByTestId('add-to-cart').click();
      await expect(page.getByTestId('cart-count')).toHaveText('1');
      await fits(page, 'product');
      expect(await violations(page)).toEqual([]);

      await page.goto('/cart');
      await expect(page.getByTestId('cart-line')).toHaveCount(1);
      await expectStylesheet(page, dir);
      await fits(page, 'cart');
      expect(await violations(page)).toEqual([]);

      await page.goto('/profile?tab=addresses');
      await page.locator('app-address-book button').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await fits(page, 'address dialog');
      expect(await violations(page)).toEqual([]);
      for (const [name, value] of [
        ['label', 'Home'],
        ['recipientName', 'Maya Cohen'],
        ['phone', '+972 50 000 0000'],
        ['city', 'Haifa'],
        ['street', 'A rather long street name that has to wrap on a narrow screen 12'],
        ['building', '3'],
      ]) {
        await page.locator(`input[name=${name}]`).fill(value);
      }
      await page.locator('input[name=building]').press('Enter');
      await expect(page.getByTestId('address')).toHaveCount(1);
      // A second one, so that the "make default" button is checked too.
      await page.getByTestId('add-address').click();
      for (const name of ['label', 'recipientName', 'phone', 'city', 'street', 'building']) {
        await page.locator(`input[name=${name}]`).fill('5');
      }
      await page.locator('input[name=building]').press('Enter');
      await expect(page.getByTestId('address')).toHaveCount(2);
      await fits(page, 'addresses');
      expect(await violations(page)).toEqual([]);
    });
  }
}

test('on a phone the buy bar sits above the tab bar and hides nothing', async ({
  page,
  request,
}) => {
  const product = await onSale(request);
  await page.setViewportSize({ width: 390, height: 844 });
  await addToCart(page, product);

  const bar = (await page.getByTestId('buy-bar').boundingBox())!;
  const tabs = (await page.locator('app-tab-bar nav').boundingBox())!;
  // Nothing of the page shows between the two bars, and the button stays clear of the tab bar.
  expect(bar.y + bar.height).toBeGreaterThanOrEqual(tabs.y);
  const button = (await page.getByTestId('add-to-cart').boundingBox())!;
  expect(button.y + button.height).toBeLessThanOrEqual(tabs.y);
  await expect(page.locator('app-tab-bar .count')).toHaveText('1');

  // The end of the page can be scrolled clear of the bar.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = (await page.locator('footer address a').last().boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual((await page.getByTestId('buy-bar').boundingBox())!.y);

  await page.locator('app-tab-bar').getByRole('link', { name: 'Cart' }).click();
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
});

test('the guest cart is read in Arabic and Hebrew', async ({ page, request }) => {
  const product = await onSale(request);
  await addToCart(page, product);

  for (const [code, heading] of [
    ['ar', 'سلتك'],
    ['he', 'הסל שלכם'],
  ]) {
    await page.evaluate((language) => localStorage.setItem('lang', language), code);
    await page.goto('/cart');
    await expect(page.locator('main h1')).toHaveText(heading);
    await expect(page.getByTestId('cart-line')).toContainText(product.name);
    await expect(page.getByTestId('total')).toContainText('₪');
  }
});
