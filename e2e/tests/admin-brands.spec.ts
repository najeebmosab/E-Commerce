// The brands dialog of PG-A02.
import { expect } from '@playwright/test';
import { signInAsAdmin, unique, violations } from './catalog';
import { overflowing, ready, test } from './support';

test('a brand is added, renamed and deleted in the dialog', async ({ page, allow }) => {
  const name = unique('Nord');
  await page.setViewportSize({ width: 320, height: 700 });
  await signInAsAdmin(page, '/admin/products');
  await ready(page, 'ltr');
  await page.getByTestId('open-brands').click();
  const dialog = page.getByRole('dialog', { name: 'Brands' });
  await expect(page.locator('ngb-modal-window')).toHaveClass(/show/);

  await page.locator('#brand-name').fill(name);
  await page.locator('#brand-name').press('Enter');
  await expect(dialog.getByText(name, { exact: true })).toBeVisible();

  allow(409, '/api/v1/admin/brands');
  await page.locator('#brand-name').fill(name.toUpperCase());
  await page.locator('#brand-name').press('Enter');
  await expect(page.locator('#brand-name-error')).toHaveText('This name is already used.');

  await dialog.getByRole('button', { name: `Rename ${name}` }).click();
  await page.locator('#brand-name').fill(`${name} Co`);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText(`${name} Co`, { exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await violations(page)).toEqual([]);
  expect(await overflowing(page)).toEqual([]);

  await dialog.getByRole('button', { name: `Delete ${name} Co` }).click();
  await page.locator('[data-choice=confirm]').click();
  await expect(page.getByText(`${name} Co`, { exact: true })).toHaveCount(0);
});
