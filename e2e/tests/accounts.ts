import { Page, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { MAIL_FOLDER } from '../playwright.config';
import { WEB_ORIGIN } from '../ports';

export const PASSWORD = 'correct horse battery staple';
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL!;
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD!;

export const newEmail = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

/** Creates a customer through the registration page, leaving the browser signed in. */
export async function register(page: Page, email = newEmail(), name = 'Maya Cohen'): Promise<string> {
  await page.goto('/register');
  await page.locator('input[name=fullName]').fill(name);
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill(PASSWORD);
  await page.locator('main button[type=submit]').click();
  await expect(page).toHaveURL('/profile');
  return email;
}

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.locator('main button[type=submit]').click();
}

/** The reset link from the development mail folder. */
export async function resetLink(email: string): Promise<string> {
  let link = '';
  await expect
    .poll(() => {
      if (!existsSync(MAIL_FOLDER)) {
        return '';
      }
      for (const file of readdirSync(MAIL_FOLDER).filter((name) => name.endsWith('.eml'))) {
        const text = readFileSync(join(MAIL_FOLDER, file), 'utf8');
        if (text.includes(`To: ${email}\r\n`)) {
          link = new RegExp(`${WEB_ORIGIN}/reset-password\\?\\S+`).exec(text)?.[0] ?? '';
        }
      }
      return link;
    })
    .not.toBe('');
  return link;
}

/** Waits until the server has ended the session; navigating earlier would cancel the request. */
export async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');
}
