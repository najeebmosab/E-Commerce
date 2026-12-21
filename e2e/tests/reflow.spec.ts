// Enlarged text, the smallest phone and keyboard focus beside the bars that stay on screen.
import { Page, expect } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, register, signIn } from './accounts';
import { placeOrder, shopper, simulate } from './orders';
import { onSale } from './shop';
import { LANGUAGES, expectStylesheet, preset, test } from './support';

async function open(page: Page, path: string, direction: 'ltr' | 'rtl'): Promise<void> {
  await page.goto(path);
  // The gallery shows sample result screens, each with a heading of its own.
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expectStylesheet(page, direction);
  await page.evaluate(() => document.fonts.ready);
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** For a failure message: the elements that reach past the right edge, with their text and font. */
const widest = (page: Page) =>
  page.evaluate(() =>
    [...document.body.querySelectorAll('*')]
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && Math.max(r.right, document.documentElement.clientWidth - r.left) > document.documentElement.clientWidth + 1)
      .slice(0, 12)
      .map(({ e, r }) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} ${Math.round(r.left)}..${Math.round(r.right)} ${getComputedStyle(e).fontFamily.slice(0, 40)} "${(e.textContent ?? '').trim().slice(0, 30)}"`),
  );

async function expectNoSidewaysScroll(page: Page, path: string): Promise<void> {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    try {
      await expect.poll(() => sidewaysScroll(page), `${path} at ${width}px, text 200%`).toBeLessThanOrEqual(1);
    } catch (error) {
      throw new Error(`${(error as Error).message}\nWider than the screen: ${JSON.stringify(await widest(page))}`);
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  }
}

for (const language of LANGUAGES) {
  test(`public pages fit with text at 200% (${language.code})`, async ({ page }) => {
    await preset(page, language.code, 'light');
    const paths = ['/', '/sign-in', '/register', '/forgot-password', '/reset-password', '/unauthorized'];
    for (const path of [...paths, '/dev/gallery']) {
      await open(page, path, language.dir);
      await expectNoSidewaysScroll(page, path);
    }
  });

  test(`account page fits with text at 200% (${language.code})`, async ({ page }) => {
    await register(page, undefined, 'Maximiliana-Alexandrina Wolfeschlegelsteinhausenbergerdorff');
    await preset(page, language.code, 'light');
    for (const path of ['/profile', '/']) {
      await open(page, path, language.dir);
      await expectNoSidewaysScroll(page, path);
    }
  });

  test(`administration fits a 320px screen, also with text at 200% (${language.code})`, async ({ page, request }) => {
    // Sales with a four-digit total, so that the dashboard's totals are as wide as they get in use (found in Stage 09).
    const product = await onSale(request, { price: 1450, stock: 5 });
    const buyer = await shopper(request, product, 1);
    await simulate(request, buyer.token, await placeOrder(request, buyer.token, 'Electronic'), 'success');
    await page.goto('/sign-in');
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL('/admin');
    await preset(page, language.code, 'light');
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, '/admin', language.dir);
    await expect.poll(() => sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await expectNoSidewaysScroll(page, '/admin');
    // Five entries in the tab bar now, on the widest page of the area.
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, '/admin/inventory', language.dir);
    await expectNoSidewaysScroll(page, '/admin/inventory');
  });
}

for (const language of LANGUAGES.filter((l) => l.dir === 'rtl')) {
  test(`labels and error messages read right to left (${language.code})`, async ({ page }) => {
    await preset(page, language.code, 'light');
    for (const path of ['/sign-in', '/register', '/forgot-password']) {
      await open(page, path, 'rtl');
      await page.locator('main button[type=submit]').click();
      await expect(page.locator('.invalid-feedback').first()).toBeVisible();
      for (const text of await page.locator('main .form-label, main .invalid-feedback').all()) {
        await expect(text, path).toHaveCSS('direction', 'rtl');
      }
      // What is typed into an e-mail field still runs left to right.
      await expect(page.locator('input[name=email]')).toHaveCSS('direction', 'ltr');
    }
  });
}

for (const language of LANGUAGES) {
  test(`the header stays on one line on a 320px screen (${language.code})`, async ({ page }) => {
    await preset(page, language.code, 'light');
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, '/sign-in', language.dir);

    const header = await page.locator('header').boundingBox();

    expect(header!.height).toBeLessThan(70);
  });
}

for (const [width, height] of [
  [320, 568],
  [844, 390],
]) {
  test(`keyboard focus is never hidden behind the header or bottom bar (${width}x${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // Without smooth scrolling, so the position is final when it is read.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const path of ['/', '/sign-in', '/register']) {
      await open(page, path, 'ltr');
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab');
        const hidden = await page.evaluate(async () => {
          // Let the page draw any error message that the move produced.
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const element = document.activeElement;
          if (!element || !element.closest('main')) {
            return null;
          }
          const box = element.getBoundingClientRect();
          const header = document.querySelector('header')!.getBoundingClientRect();
          const bar = document.querySelector('.tabbar')?.getBoundingClientRect();
          const covered = box.top < header.bottom - 1 || (bar?.height && box.bottom > bar.top + 1);
          return covered ? element.outerHTML.slice(0, 80) : null;
        });
        expect(hidden, path).toBeNull();
      }
    }
  });
}

for (const language of LANGUAGES) {
  test(`no word of the home heading is cut in two with text at 200% (${language.code})`, async ({
    page,
  }) => {
    await preset(page, language.code, 'light');
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await open(page, '/', language.dir);
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      const cut = await page.locator('main h1').evaluate((heading) => {
        const text = heading.firstChild as Text;
        return [...text.data.matchAll(/[^\s\u05BE-]+/g)]
          .filter((word) => {
            const range = document.createRange();
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word[0].length);
            const lines = [...range.getClientRects()].map((r) => Math.round(r.top));
            return new Set(lines).size > 1;
          })
          .map((word) => word[0]);
      });
      expect(cut, `${width}px`).toEqual([]);
    }
  });
}
