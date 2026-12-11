import AxeBuilder from '@axe-core/playwright';
import { Page, expect } from '@playwright/test';
import { register } from './accounts';
import { LANGUAGES, THEMES, expectStylesheet, overflowing, preset, test } from './support';

const WIDTHS = [320, 390, 430, 768, 1024, 1440, 1920, 3840];
const PAGES = ['/sign-in', '/register', '/forgot-password', '/reset-password?email=a%40b.co&token=x'];

async function open(page: Page, path: string, direction: 'ltr' | 'rtl'): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectStylesheet(page, direction);
  await page.evaluate(() => document.fonts.ready);
}

for (const width of WIDTHS) {
  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`authentication pages at ${width}px ${language.code} ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
        await preset(page, language.code, theme);

        for (const path of PAGES) {
          await open(page, path, language.dir);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

          // Submitting empty shows every validation message, the widest state of the form.
          const submit = page.locator('main button[type=submit]');
          await submit.click();
          await expect(page.locator('.invalid-feedback').first()).toBeVisible();
          // No raw translation keys.
          await expect(page.locator('main')).not.toContainText(/auth\.\w/);
          expect(await overflowing(page), path).toEqual([]);
          const box = (await submit.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
      });
    }
  }
}

// An automated scan finds only part of the possible problems. It is not a WCAG conformance claim.
async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} (${n.failureSummary})`).join('; ')}`,
  );
}

for (const language of LANGUAGES) {
  for (const theme of THEMES) {
    test(`no detectable accessibility violations on authentication pages (${language.code} ${theme})`, async ({
      page,
    }) => {
      await preset(page, language.code, theme);

      for (const path of PAGES) {
        await open(page, path, language.dir);
        expect(await violations(page), path).toEqual([]);
        await page.locator('main button[type=submit]').click();
        await expect(page.locator('.invalid-feedback').first()).toBeVisible();
        expect(await violations(page), `${path} with errors`).toEqual([]);
      }

      await open(page, '/reset-password', language.dir);
      expect(await violations(page), 'expired link').toEqual([]);
      await open(page, '/unauthorized', language.dir);
      expect(await violations(page), 'no access').toEqual([]);
    });
  }
}

for (const language of LANGUAGES) {
  test(`account page fits a small phone and passes the scan (${language.code})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await register(page);
    await preset(page, language.code, 'dark');
    await page.reload();
    await expectStylesheet(page, language.dir);
    await expect(page.getByTestId('profile-email')).toBeVisible();

    expect(await overflowing(page)).toEqual([]);
    expect(await violations(page)).toEqual([]);
  });
}
