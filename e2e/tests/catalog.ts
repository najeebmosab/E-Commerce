import { crc32, deflateSync } from 'node:zlib';
import { APIRequestContext, Page, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { API_ORIGIN } from '../ports';
import { ADMIN_EMAIL, ADMIN_PASSWORD, signIn } from './accounts';

export const API = `${API_ORIGIN}/api/v1`;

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
  // Let finite transitions end first (a modal fades in): axe reads the colours blended with the opacity at that instant,
  // so on a slow runner it can report contrast of a half-faded dialog. The rules and the page are unchanged.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join('; ')}`,
  );
}

export const unique = (name: string) => `${name} ${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`;

/** A real PNG of one colour, so that the server has something genuine to decode. */
export function png(width: number, height: number, [r, g, b] = [70, 110, 160]): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const frame = Buffer.alloc(8);
    frame.writeUInt32BE(data.length, 0);
    frame.writeUInt32BE(crc32(body), 4);
    return Buffer.concat([frame.subarray(0, 4), body, frame.subarray(4)]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Buffer.from([r, g, b]))]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array<Buffer>(height).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export interface Published {
  id: number;
  slug: string;
  name: string;
}

/** A product on sale, with one picture and one variant, made through the administration API. */
export async function publish(
  request: APIRequestContext,
  token: string,
  {
    name,
    categoryId,
    brandId = null,
    price = 100,
    stock = 5,
    pictureSize = 600,
  }: {
    name: string;
    categoryId: number;
    brandId?: number | null;
    price?: number;
    stock?: number;
    pictureSize?: number;
  },
): Promise<Published> {
  const product = await post<{ id: number; slug: string; rowVersion: string }>(
    request,
    token,
    'admin/products',
    { name: { en: name }, categoryId, brandId },
  );
  await post(request, token, `admin/products/${product.id}/variants`, {
    sku: unique('P').replace(/\s/g, '-'),
    price,
    optionValueIds: [],
    initialStock: stock,
  });
  const headers = { Authorization: `Bearer ${token}` };
  const picture = await request.post(`${API}/admin/products/${product.id}/images`, {
    headers,
    multipart: {
      altEn: `${name} on a table`,
      file: { name: 'photo.png', mimeType: 'image/png', buffer: png(pictureSize, pictureSize) },
    },
    ignoreHTTPSErrors: true,
  });
  expect(picture.status()).toBe(201);
  await post(request, token, `admin/products/${product.id}/status`, {
    status: 'Published',
    rowVersion: product.rowVersion,
  });
  return { id: product.id, slug: product.slug, name };
}
