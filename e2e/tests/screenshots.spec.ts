import { expect } from '@playwright/test';
import { preset, ready, test } from './support';

// Pictures of the running application, for the stage report.
const folder = '../docs/reports/screenshots/stage-01';
const shots = [
  { name: 'desktop-1440-en-light', width: 1440, height: 900, lang: 'en', dir: 'ltr', theme: 'light' },
  { name: 'desktop-1440-ar-dark', width: 1440, height: 900, lang: 'ar', dir: 'rtl', theme: 'dark' },
  { name: 'mobile-390-en-dark', width: 390, height: 844, lang: 'en', dir: 'ltr', theme: 'dark' },
  { name: 'mobile-390-ar-light', width: 390, height: 844, lang: 'ar', dir: 'rtl', theme: 'light' },
  { name: 'mobile-390-he-light', width: 390, height: 844, lang: 'he', dir: 'rtl', theme: 'light' },
] as const;

for (const shot of shots) {
  test(`screenshot ${shot.name}`, async ({ page }) => {
    await page.setViewportSize({ width: shot.width, height: shot.height });
    await preset(page, shot.lang, shot.theme);
    await page.goto('/');
    await ready(page, shot.dir);

    await page.screenshot({ path: `${folder}/${shot.name}.png` });
  });
}

test('screenshot dialog in Arabic on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await preset(page, 'ar', 'light');
  await page.goto('/');
  await ready(page, 'rtl');
  await page.getByTestId('open-dialog').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);

  await page.screenshot({ path: `${folder}/mobile-390-ar-dialog.png` });
});
