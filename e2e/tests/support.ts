import { Page, expect, test as base } from '@playwright/test';

export const LANGUAGES = [
  { code: 'en', dir: 'ltr', title: 'Considered objects for everyday rooms' },
  { code: 'ar', dir: 'rtl', title: 'أشياء مختارة بعناية لغرف كل يوم' },
  { code: 'he', dir: 'rtl', title: 'חפצים שנבחרו בקפידה לחדרים של יום־יום' },
] as const;
export const THEMES = ['light', 'dark'] as const;

/** An error status that a test expects, so it is not reported as a problem. */
export type Allow = (status: number, path: string) => void;

/** Every test fails on a script error, a console error or an unexpected failed request. */
export const test = base.extend<{ problems: string[]; allow: Allow; allowed: [number, string][] }>({
  // A visitor without a session is told so when the application starts.
  allowed: async ({}, use) => use([[401, '/api/v1/auth/refresh']]),
  allow: async ({ allowed }, use) => use((status, path) => void allowed.push([status, path])),
  problems: [
    async ({ page, allowed }, use) => {
      const problems: string[] = [];
      const expected = (status: string, url: string) =>
        allowed.some(([code, path]) => status.includes(String(code)) && url.includes(path));
      page.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
      page.on('console', (message) => {
        if (expected(message.text(), message.location().url)) {
          return;
        }
        // NG0913 is a development-server hint about which image happened to paint last (here a lazy table thumbnail, on purpose);
        // it depends on timing, and does not exist in a production build. Every other warning and error still fails the test.
        if (message.text().includes('NG0913')) {
          return;
        }
        if (message.type() === 'error' || message.type() === 'warning') {
          problems.push(`console ${message.type()}: ${message.text()}`);
        }
      });
      page.on('requestfailed', (request) => {
        // A request that is replaced or abandoned while loading is cancelled on purpose (a page change, a new search).
        // Each browser words it its own way: Chromium, Firefox and WebKit.
        const cancelled = ['net::ERR_ABORTED', 'NS_BINDING_ABORTED', 'Load request cancelled'];
        if (!cancelled.includes(request.failure()?.errorText ?? '')) {
          problems.push(`request failed: ${request.url()} ${request.failure()?.errorText}`);
        }
      });
      page.on('response', (response) => {
        if (response.status() >= 400 && !expected(String(response.status()), response.url())) {
          problems.push(`HTTP ${response.status()}: ${response.url()}`);
        }
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

/** The development-only component gallery. */
export const GALLERY = '/dev/gallery';

/** Waits until the page is ready: texts, fonts and exactly one Bootstrap stylesheet. */
export async function ready(page: Page, direction: 'ltr' | 'rtl'): Promise<void> {
  await expect(page.locator('main h1').first()).toBeVisible();
  await expectStylesheet(page, direction);
  await page.evaluate(() => document.fonts.ready);
}

/** The gallery, once its texts have arrived and it has heard from the server. */
export async function openGallery(page: Page, direction: 'ltr' | 'rtl'): Promise<void> {
  await page.goto(GALLERY);
  await expect(page.getByTestId('api-status')).toHaveAttribute('data-status', 'healthy');
  await ready(page, direction);
}

export async function expectStylesheet(page: Page, direction: 'ltr' | 'rtl'): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')]
          .filter((link) => link.href.includes('/vendor/bootstrap-') && link.media !== 'not all')
          .map((link) => link.getAttribute('href')),
      ),
    )
    .toEqual([`vendor/bootstrap-${direction}.css`]);
}

export async function preset(page: Page, language: string, theme: string): Promise<void> {
  await page.addInitScript(
    ([lang, mode]) => {
      localStorage.setItem('lang', lang);
      localStorage.setItem('theme', mode);
    },
    [language, theme],
  );
}

/**
 * Elements that stick out of the window horizontally. `overflow: clip` on body would otherwise hide
 * them. What sits in a row that scrolls sideways on purpose does not count, as long as the row
 * itself fits.
 */
export async function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const outside = (element: Element) => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && (box.left < -1 || box.right > width + 1);
    };
    const inScrollingRow = (element: Element) => {
      for (let row = element.parentElement; row && row !== document.body; row = row.parentElement) {
        if (['auto', 'scroll'].includes(getComputedStyle(row).overflowX) && !outside(row)) {
          return true;
        }
      }
      return false;
    };
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => outside(element) && !inScrollingRow(element))
      .map((element) => {
        const box = element.getBoundingClientRect();
        return `${element.tagName.toLowerCase()}.${element.className} ${Math.round(box.left)}..${Math.round(box.right)} of ${width}`;
      });
  });
}
