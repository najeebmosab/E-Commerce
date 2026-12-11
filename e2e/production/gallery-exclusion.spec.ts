// The component gallery and its sample data are development tools. None of it may ship.
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const BUILD = join(__dirname, '../../frontend/dist/e-ecommerc-web/browser');

const files = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

test('the built files contain no trace of the gallery', () => {
  const all = files(BUILD);
  expect(all.length).toBeGreaterThan(20);

  const named = all.map((f) => relative(BUILD, f)).filter((f) => /gallery|teapot|\.map$/i.test(f));
  expect(named).toEqual([]);

  const mentioning = all
    .filter((f) => /\.(js|css|html|json)$/.test(f))
    .filter((f) => /gallery|TS-1042|STORE_NAV|dome table lamp/i.test(readFileSync(f, 'utf8')))
    .map((f) => relative(BUILD, f));
  expect(mentioning).toEqual([]);
});

test('the gallery address shows "page not found"', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    // "Not signed in" is the expected answer to the session check.
    if (message.type() === 'error' && !message.location().url.includes('/api/')) {
      problems.push(message.text());
    }
  });

  await page.goto('/dev/gallery');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  await expect(page.locator('app-gallery-page')).toHaveCount(0);
  // Also no violation of the content security policy.
  expect(problems).toEqual([]);
});

test('its texts and pictures are not served', async ({ request }) => {
  for (const path of ['/i18n/gallery/en.json', '/gallery/img/lamp.png']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  expect((await request.get('/i18n/common/en.json')).status()).toBe(200);
});

test('the production pages work under the content security policy', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) {
      blocked.push(message.text());
    }
  });

  for (const [path, heading] of [
    ['/', 'Considered objects for everyday rooms'],
    ['/sign-in', 'Welcome back'],
    ['/register', null],
  ] as const) {
    await page.goto(path);
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    if (heading) {
      await expect(title).toHaveText(heading);
    }
  }
  expect(blocked).toEqual([]);
});
