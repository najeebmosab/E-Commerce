import { expect } from '@playwright/test';
import { LANGUAGES, THEMES, overflowing, preset, ready, test } from './support';

const WIDTHS = [320, 390, 430, 768, 1024, 1440, 1920, 3840];

for (const width of WIDTHS) {
  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`${width}px ${language.code} ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
        await preset(page, language.code, theme);
        await page.goto('/');
        await ready(page, language.dir);

        await expect(page.getByRole('heading', { level: 1 })).toHaveText(language.title);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        expect(await overflowing(page)).toEqual([]);

        // Phones and small tablets get the bottom bar; wider screens get the links in the header.
        await expect(page.locator('.tabbar')).toBeVisible({ visible: width < 1024 });
        await expect(page.locator('header nav')).toBeVisible({ visible: width >= 1024 });

        // Touch targets in the header.
        for (const id of ['language-toggle', 'theme-toggle']) {
          const box = (await page.getByTestId(id).boundingBox())!;
          expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        }

        await page.getByTestId('language-toggle').click();
        await expect(page.getByTestId('language-menu')).toBeVisible();
        await expect.poll(() => overflowing(page)).toEqual([]);
      });
    }
  }
}
