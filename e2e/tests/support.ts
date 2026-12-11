import { Page, expect, test as base } from '@playwright/test';

export const LANGUAGES = [
  { code: 'en', dir: 'ltr', title: 'The foundation is in place' },
  { code: 'ar', dir: 'rtl', title: 'أساس المشروع جاهز' },
  { code: 'he', dir: 'rtl', title: 'התשתית מוכנה' },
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
        if (message.type() === 'error' || message.type() === 'warning') {
          problems.push(`console ${message.type()}: ${message.text()}`);
        }
      });
      page.on('requestfailed', (request) => {
        // A stylesheet that is replaced while still loading is cancelled on purpose.
        if (request.failure()?.errorText !== 'net::ERR_ABORTED') {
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

/** Waits until the page is ready: texts, server answer, fonts and exactly one Bootstrap stylesheet. */
export async function ready(page: Page, direction: 'ltr' | 'rtl'): Promise<void> {
  await expect(page.getByTestId('api-status')).toHaveAttribute('data-status', 'healthy');
  await expectStylesheet(page, direction);
  await page.evaluate(() => document.fonts.ready);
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

/** Elements that stick out of the window horizontally. `overflow: clip` on body would otherwise hide them. */
export async function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && (box.left < -1 || box.right > width + 1);
      })
      .map((element) => {
        const box = element.getBoundingClientRect();
        return `${element.tagName.toLowerCase()}.${element.className} ${Math.round(box.left)}..${Math.round(box.right)} of ${width}`;
      });
  });
}
