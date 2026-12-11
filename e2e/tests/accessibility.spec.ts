import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { LANGUAGES, THEMES, openGallery, preset, ready, test } from './support';

// An automated scan finds only part of the possible problems. It is not a WCAG conformance claim.
for (const language of LANGUAGES) {
  for (const theme of THEMES) {
    test(`no automatically detectable violations (${language.code} ${theme})`, async ({ page }) => {
      await preset(page, language.code, theme);
      await page.goto('/');
      await ready(page, language.dir);

      const scan = () =>
        new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const summary = (results: Awaited<ReturnType<typeof scan>>) =>
        results.violations.map(
          (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} (${n.failureSummary})`).join('; ')}`,
        );

      expect(summary(await scan())).toEqual([]);

      // Every shared component, then a dialog over them.
      await openGallery(page, language.dir);
      expect(summary(await scan())).toEqual([]);

      await page.getByTestId('open-dialog').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);
      await page.waitForTimeout(400); // let the fade finish, or contrast is measured half-way
      expect(summary(await scan())).toEqual([]);
    });
  }
}
