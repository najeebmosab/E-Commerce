import { APIRequestContext, Page, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ADMIN_EMAIL, ADMIN_PASSWORD, signIn } from './accounts';

export const API = 'https://localhost:7080/api/v1';

export async function signInAsAdmin(page: Page, path = '/admin'): Promise<void> {
  await page.goto('/sign-in');
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL('/admin');
  if (path !== '/admin') {
    await page.goto(path);
  }
}

/** For preparing data without clicking through the screens. */
export async function adminToken(request: APIRequestContext): Promise<string> {
  const reply = await request.post(`${API}/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    headers: { 'X-CSRF': '1' },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(200);
  return ((await reply.json()) as { accessToken: string }).accessToken;
}

export async function post<T = { id: number }>(
  request: APIRequestContext,
  token: string,
  path: string,
  data: unknown,
): Promise<T> {
  const reply = await request.post(`${API}/${path}`, {
    data,
    headers: { Authorization: `Bearer ${token}` },
    ignoreHTTPSErrors: true,
  });
  expect(reply.ok(), `${path}: ${reply.status()} ${await reply.text()}`).toBe(true);
  return (await reply.json()) as T;
}

/** Serious and critical problems, and everything else axe finds at levels A and AA. */
export async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join('; ')}`,
  );
}

export const unique = (name: string) => `${name} ${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`;
