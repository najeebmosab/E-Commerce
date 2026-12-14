import { WEB_ORIGIN } from '../ports';
import { expect } from '@playwright/test';
import { sql } from '../database';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  PASSWORD,
  newEmail,
  register,
  resetLink,
  signIn,
  signOut,
} from './accounts';
import { test } from './support';

const NEW_PASSWORD = 'an entirely different passphrase';

test('registers a customer, who stays signed in after a reload', async ({ page }) => {
  const email = await register(page);

  await expect(page.getByTestId('profile-email')).toHaveText(email);
  await expect(page.getByTestId('profile-role')).toHaveText('Customer');

  await page.reload();
  await expect(page).toHaveURL('/profile');
  await expect(page.getByTestId('profile-name')).toHaveText('Maya Cohen');
});

test('keeps tokens out of reach of scripts and web storage', async ({ page, context }) => {
  const tokens: string[] = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('/api/v1/auth/register')) {
      tokens.push(((await response.json()) as { accessToken: string }).accessToken);
    }
  });
  await register(page);

  const [cookie] = (await context.cookies(`${WEB_ORIGIN}/api/v1/auth/refresh`)).filter(
    (c) => c.name === '__Secure-rt',
  );
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    path: '/api/v1/auth',
  });
  const readable = await page.evaluate(
    () => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie,
  );
  expect(tokens).toHaveLength(1);
  expect(readable).not.toContain(tokens[0]);
  expect(readable).not.toContain(cookie.value);
  expect(readable).not.toMatch(/eyJ[\w-]+\./);
});

test('signs out, and the session cannot be brought back', async ({ page }) => {
  await register(page);

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(page).toHaveURL('/sign-in');
  await page.goto('/profile');
  await expect(page).toHaveURL('/sign-in?returnUrl=%2Fprofile');
});

test('refuses a wrong password, then accepts the right one', async ({ page, allow }) => {
  allow(401, '/api/v1/auth/login');
  const email = await register(page);
  await signOut(page);

  await signIn(page, email, 'not the password');
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect');
  await expect(page).toHaveURL('/sign-in');

  await signIn(page, email);
  await expect(page).toHaveURL('/profile');
});

test('says on the field that an email is already registered', async ({ page, allow }) => {
  allow(409, '/api/v1/auth/register');
  const email = await register(page);
  await signOut(page);

  await page.goto('/register');
  await page.locator('input[name=fullName]').fill('Someone Else');
  await page.locator('input[name=email]').fill(email.toUpperCase());
  await page.locator('input[name=password]').fill(PASSWORD);
  await page.locator('main button[type=submit]').click();

  await expect(page.locator('#email-error')).toHaveText('An account already uses this email.');
  await expect(page.locator('input[name=email]')).toBeFocused();
});

test('refuses a common password with a message from the server', async ({ page, allow }) => {
  allow(400, '/api/v1/auth/register');
  await page.goto('/register');
  await page.locator('input[name=fullName]').fill('Maya');
  await page.locator('input[name=email]').fill(newEmail());
  await page.locator('input[name=password]').fill('password1');
  await page.locator('main button[type=submit]').click();

  await expect(page.locator('#password-error')).toContainText('too common');
});

test('lets an administrator in through the same sign-in page', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL('/sign-in?returnUrl=%2Fadmin');

  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);

  await expect(page).toHaveURL('/admin');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Administration');
  await expect(page.getByTestId('admin-user')).toHaveText(ADMIN_EMAIL);
  await page.reload();
  await expect(page.getByTestId('admin-user')).toHaveText(ADMIN_EMAIL);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');
});

test('keeps a customer out of administration', async ({ page }) => {
  await register(page);

  await expect(page.locator('a[href="/admin"]')).toHaveCount(0);
  await page.goto('/admin');

  await expect(page).toHaveURL('/unauthorized');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'You do not have access to this page',
  );
});

test('the server refuses what the browser hides', async ({ page, request }) => {
  await register(page);

  expect((await request.get('/api/v1/me')).status()).toBe(401);
  // A forged role in a request body is refused outright.
  const escalation = await request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF': '1' },
    data: { fullName: 'Mallory', email: newEmail(), password: PASSWORD, role: 'Admin' },
  });
  expect(escalation.status()).toBe(400);
  const noCsrf = await page.request.post('/api/v1/auth/refresh');
  expect(noCsrf.status()).toBe(403);
});

for (const target of ['https://evil.example/', '//evil.example/', '/\\evil.example']) {
  test(`does not follow the return address ${target} after sign-in`, async ({ page }) => {
    const email = await register(page);
    await signOut(page);

    await page.goto(`/sign-in?returnUrl=${encodeURIComponent(target)}`);
    await signIn(page, email);

    await expect(page).toHaveURL(`${WEB_ORIGIN}/profile`);
  });
}

test('recovers a forgotten password, and the link works only once', async ({ page, allow }) => {
  allow(401, '/api/v1/auth/login');
  allow(422, '/api/v1/auth/reset-password');
  const email = await register(page);
  await signOut(page);

  await page.getByRole('link', { name: 'Forgot password?' }).click();
  // The sign-in page has an email field too: wait until it has been replaced.
  await expect(page).toHaveURL('/forgot-password');
  await page.locator('input[name=email]').fill(email);
  await page.locator('main button[type=submit]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email');

  const link = await resetLink(email);
  await page.goto(link);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose a new password');
  // The token leaves the address bar as soon as it has been read.
  await expect(page).toHaveURL('/reset-password');
  await page.locator('input[name=password]').fill(NEW_PASSWORD);
  await page.locator('input[name=again]').fill(NEW_PASSWORD);
  await page.locator('main button[type=submit]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Password changed');

  await page.goto(link);
  await page.locator('input[name=password]').fill('yet another passphrase');
  await page.locator('input[name=again]').fill('yet another passphrase');
  await page.locator('main button[type=submit]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This link no longer works');

  await page.goto('/sign-in');
  await signIn(page, email);
  await expect(page.getByRole('alert')).toContainText('incorrect');
  await signIn(page, email, NEW_PASSWORD);
  await expect(page).toHaveURL('/profile');
});

test('asks to sign in again when the session has ended on the server', async ({ page, allow }) => {
  allow(401, '/api/v1/me');
  const email = await register(page);
  await page.locator('header app-logo').click();
  await expect(page).toHaveURL('/');

  // End the session behind the application's back.
  const ended = await page.request.post('/api/v1/auth/logout', { headers: { 'X-CSRF': '1' } });
  expect(ended.status()).toBe(204);
  await page.getByTestId('account-link').click();

  await expect(page).toHaveURL('/sign-in?returnUrl=%2Fprofile&reason=expired');
  await expect(page.getByRole('status')).toContainText('Your session has ended');
  await signIn(page, email);
  await expect(page).toHaveURL('/profile');
});

test('drops a deactivated account at once and explains at sign-in', async ({ page, allow }) => {
  allow(401, '/api/v1/me');
  allow(403, '/api/v1/auth/login');
  const email = await register(page);

  sql(`UPDATE AspNetUsers SET IsActive = 0, DeactivatedAtUtc = SYSUTCDATETIME() WHERE Email = '${email}'`);
  await page.reload();

  await expect(page).toHaveURL('/sign-in?returnUrl=%2Fprofile');
  await signIn(page, email);
  await expect(page.getByRole('alert')).toContainText('This account is deactivated');
});

test('signing out in one tab signs out the other', async ({ page, context }) => {
  await register(page);
  const second = await context.newPage();
  await second.goto('/profile');
  await expect(second.getByTestId('profile-email')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(second).toHaveURL('/sign-in');
});

test('two tabs reloading together both stay signed in', async ({ page, context }) => {
  await register(page);
  const second = await context.newPage();
  await second.goto('/profile');
  // Reloading a tab whose session is still being restored would throw away the new cookie.
  await expect(second.getByTestId('profile-email')).toBeVisible();

  for (let i = 0; i < 3; i++) {
    await Promise.all([page.reload(), second.reload()]);
    await expect(page.getByTestId('profile-email')).toBeVisible();
    await expect(second.getByTestId('profile-email')).toBeVisible();
  }
});

test('can be used with the keyboard alone', async ({ page }) => {
  const email = await register(page);
  await signOut(page);
  await expect(page).toHaveURL('/sign-in');
  const outline = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!);
      return `${style.outlineStyle} ${style.outlineWidth}`;
    });

  await page.locator('input[name=email]').focus();
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await expect(page.locator('input[name=password]')).toBeFocused();
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Tab');
  const reveal = page.getByRole('button', { name: 'Show password' });
  await expect(reveal).toBeFocused();
  expect(await outline()).toBe('solid 3px');
  await page.keyboard.press('Space');
  await expect(reveal).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('input[name=password]')).toHaveAttribute('type', 'text');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL('/profile');
});

test('does not show the account again with the back button after signing out', async ({ page }) => {
  await register(page);
  await signOut(page);

  await page.goBack();

  await expect(page).toHaveURL('/sign-in?returnUrl=%2Fprofile');
  await expect(page.getByTestId('profile-email')).toHaveCount(0);
});

test('says the server cannot be reached when the session cannot be restored', async ({ page, allow }) => {
  allow(503, '/api/v1/auth/refresh');
  await register(page);
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 503, body: '' }));

  await page.reload();

  await expect(page.getByRole('alert')).toContainText('Cannot reach the server');
  await page.unroute('**/api/v1/auth/refresh');
  await page.reload();
  await expect(page).toHaveURL('/profile');
});

test('follows another tab that signs in with a different account', async ({ page, context }) => {
  // The second tab is opened as a visitor, before either account is signed in.
  const second = await context.newPage();
  await second.goto('/register');
  await expect(second.locator('input[name=email]')).toBeVisible();
  const first = await register(page);
  await expect(page.getByTestId('profile-email')).toHaveText(first);

  const other = newEmail();
  await second.locator('input[name=fullName]').fill('Second Person');
  await second.locator('input[name=email]').fill(other);
  await second.locator('input[name=password]').fill(PASSWORD);
  await second.locator('main button[type=submit]').click();

  await expect(page.getByTestId('profile-email')).toHaveText(other);
});
