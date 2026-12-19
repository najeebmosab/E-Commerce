// The two application shells, and that their navigation lists only pages that exist.
import AxeBuilder from '@axe-core/playwright';
import { Page, expect } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, register, signIn } from './accounts';
import { LANGUAGES, THEMES, overflowing, preset, ready, test } from './support';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

/** The addresses of the links that can be seen in the header, navigation and footer. */
const shellLinks = (page: Page) =>
  page.evaluate(() => [
    ...new Set(
      [...document.querySelectorAll<HTMLAnchorElement>('header a, nav a, footer a, aside a')]
        // Only addresses of this application: the store's phone and e-mail are not pages.
        .filter((a) => a.protocol.startsWith('http') && a.getClientRects().length > 0)
        .map((a) => new URL(a.href).pathname),
    ),
  ]);

/** Following any of them must show a real page, not "not found". */
async function expectAllToExist(page: Page, links: string[]): Promise<void> {
  for (const path of links) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('app-not-found-page'), path).toHaveCount(0);
  }
}

async function signInAsAdmin(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL('/admin');
}

for (const [name, size] of [
  ['phone', PHONE],
  ['desktop', DESKTOP],
] as const) {
  test(`a guest sees only pages that exist (${name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await ready(page, 'ltr');

    const links = await shellLinks(page);

    expect(links.sort()).toEqual(['/', '/cart', '/products', '/sign-in']);
    await expectAllToExist(page, links);
  });

  test(`a customer is not offered administration (${name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await register(page);
    await page.goto('/');
    await ready(page, 'ltr');

    const links = await shellLinks(page);

    expect(links.sort()).toEqual(['/', '/cart', '/orders', '/products', '/profile']);
    await expectAllToExist(page, links);
  });

  test(`an administrator sees only pages that exist (${name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await signInAsAdmin(page);
    await expect(page.locator('main h1')).toBeVisible();
    const inAdmin = await shellLinks(page);
    for (const path of inAdmin) {
      expect([
        '/',
        '/admin',
        '/admin/products',
        '/admin/categories',
        '/admin/inventory',
        '/admin/orders',
        '/admin/coupons',
        '/admin/customers',
        '/admin/settings',
        '/profile',
      ]).toContain(path);
    }

    await page.goto('/');
    await ready(page, 'ltr');
    const inStore = await shellLinks(page);
    expect(inStore.sort()).toEqual(['/', '/admin', '/products', '/profile']);
    await expectAllToExist(page, inStore);
  });
}

test('the focus moves to the heading of the page that was opened', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  await ready(page, 'ltr');

  await page.getByTestId('account-link').click();

  await expect(page).toHaveURL('/sign-in');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('an administrator moves between administration and store', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await signInAsAdmin(page);
  await expect(page.locator('app-side-rail')).toBeVisible();
  await expect(page.locator('app-tab-bar nav')).toBeHidden();

  await page.getByTestId('view-store').click();

  await expect(page).toHaveURL('/');
  await page.locator('header nav a[href="/admin"]').click();
  await expect(page).toHaveURL('/admin');
});

test('on a phone, "More" holds what the tab bar cannot', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await signInAsAdmin(page);
  await expect(page.locator('app-side-rail')).toBeHidden();
  const more = page.locator('app-tab-bar [data-nav=more]');

  await more.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
  // The rows line up, whether they are links or buttons.
  await expect
    .poll(async () => {
      const edges = await dialog
        .locator('li i')
        .evaluateAll((icons) => icons.map((i) => Math.round(i.getBoundingClientRect().left)));
      return new Set(edges).size;
    })
    .toBe(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(more).toBeFocused();

  await more.click();
  await dialog.getByRole('link', { name: 'View store' }).click();
  await expect(page).toHaveURL('/');
  await expect(dialog).toBeHidden();
});

test('administration stays closed to a customer, whatever the navigation shows', async ({
  page,
}) => {
  await register(page);

  await page.goto('/admin');

  await expect(page).toHaveURL('/unauthorized');
  await expect(page.locator('app-admin-layout')).toHaveCount(0);
});

for (const language of LANGUAGES) {
  for (const theme of THEMES) {
    test(`administration has no automatically detectable violations (${language.code} ${theme})`, async ({
      page,
    }) => {
      await signInAsAdmin(page);
      await preset(page, language.code, theme);
      const scan = async () =>
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze()
        ).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join('; ')}`);

      for (const size of [DESKTOP, PHONE]) {
        await page.setViewportSize(size);
        await page.goto('/admin');
        await ready(page, language.dir);
        expect(await overflowing(page)).toEqual([]);
        expect(await scan()).toEqual([]);
      }

      await page.locator('app-tab-bar [data-nav=more]').click();
      await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
      await page.waitForTimeout(400); // let the fade finish, or contrast is measured half-way
      expect(await scan()).toEqual([]);
    });
  }
}

test('the shells are still usable on a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await signInAsAdmin(page);
  await expect(page.locator('app-tab-bar nav')).toBeVisible();
  expect(await overflowing(page)).toEqual([]);

  await page.goto('/');
  await ready(page, 'ltr');
  expect((await page.locator('app-tab-bar nav').boundingBox())!.height).toBeLessThan(70);
  expect(await overflowing(page)).toEqual([]);
});
