import { Locator, Page, expect } from '@playwright/test';
import { PASSWORD, register, signIn, signOut } from './accounts';
import { signInAsAdmin } from './catalog';
import { test } from './support';

/** Fills the open address dialog with the keyboard alone, starting from its first field. */
async function typeAddress(page: Page, label: string): Promise<void> {
  await page.locator('input[name=label]').focus();
  for (const value of [label, 'Maya Cohen', '+972 50 000 0000', 'Haifa', 'HaNamal 12', '3']) {
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(value);
    await page.keyboard.press('Tab');
  }
}

const addresses = (page: Page): Locator => page.getByTestId('address');
const address = (page: Page, label: string) =>
  addresses(page).filter({ has: page.getByRole('heading', { name: label }) });

test('the address book is kept with the keyboard alone', async ({ page }) => {
  await register(page);
  await page.getByRole('link', { name: 'Addresses' }).click();
  await expect(page.getByText('No saved addresses')).toBeVisible();

  await page.getByRole('button', { name: 'Add address' }).press('Enter');
  const dialog = page.getByRole('dialog');
  // An empty form is refused, and the keyboard goes to the first field at fault.
  await page.locator('input[name=notes], textarea[name=notes]').press('Tab');
  await dialog.getByRole('button', { name: 'Save address' }).press('Enter');
  await expect(page.locator('input[name=label]')).toBeFocused();
  await expect(page.locator('#label-error')).toBeVisible();
  await typeAddress(page, 'Home');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(address(page, 'Home')).toContainText('Default');

  await page.getByTestId('add-address').press('Enter');
  await typeAddress(page, 'Work');
  await page.keyboard.press('Enter');
  await expect(addresses(page)).toHaveCount(2);

  await address(page, 'Work').locator('[data-action=default]').press('Enter');
  await expect(address(page, 'Work')).toContainText('Default');
  await expect(address(page, 'Home')).not.toContainText('Default');

  await address(page, 'Home').locator('[data-action=edit]').press('Enter');
  await expect(page.locator('input[name=city]')).toHaveValue('Haifa');
  await page.locator('input[name=city]').fill('Acre');
  await page.locator('input[name=city]').press('Enter');
  await expect(address(page, 'Home')).toContainText('Acre');

  await address(page, 'Work').locator('[data-action=delete]').press('Enter');
  // The safe choice has the focus.
  await expect(page.locator('[data-choice=cancel]')).toBeFocused();
  await page.locator('[data-choice=confirm]').press('Enter');
  await expect(addresses(page)).toHaveCount(1);
  await expect(address(page, 'Home')).toContainText('Default');

  await page.reload();
  await expect(address(page, 'Home')).toContainText('Acre');
});

test('a customer edits the profile and changes the password', async ({ page, allow }) => {
  const email = await register(page);

  await page.locator('input[name=fullName]').fill('Maya Levi');
  await page.locator('input[name=phone]').fill('+972 50 111 1111');
  await page.locator('select[name=language]').selectOption('he');
  await page.getByTestId('profile-form').locator('button[type=submit]').click();
  await expect(page.getByTestId('profile-name')).toHaveText('Maya Levi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
  await page.reload();
  await expect(page.locator('input[name=phone]')).toHaveValue('+972 50 111 1111');
  await page.locator('select[name=language]').selectOption('en');
  await page.getByTestId('profile-form').locator('button[type=submit]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.getByRole('link', { name: 'Password' }).click();
  const form = page.getByTestId('password-form');
  const next = `${PASSWORD} again`;
  await form.locator('input[name=currentPassword]').fill('not the password');
  await form.locator('input[name=newPassword]').fill(next);
  await form.locator('input[name=repeatPassword]').fill(next);
  allow(422, '/api/v1/me/password');
  await form.locator('button[type=submit]').click();
  await expect(page.getByText('The current password is wrong.')).toBeVisible();
  await form.locator('input[name=currentPassword]').fill(PASSWORD);
  await form.locator('button[type=submit]').click();
  await expect(page.getByText('Your password was changed')).toBeVisible();

  await page.getByRole('link', { name: 'Profile' }).click();
  await signOut(page);
  await signIn(page, email, next);
  await expect(page).toHaveURL('/profile');
});

test('an administrator has no address book', async ({ page }) => {
  await signInAsAdmin(page, '/profile?tab=addresses');

  await expect(page.getByTestId('profile-email')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Addresses' })).toHaveCount(0);
  await expect(page.getByText('No saved addresses')).toHaveCount(0);
});
