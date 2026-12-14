// Products on sale and customers with things in their carts, for the Stage 06 tests.
import { APIRequestContext, Page, expect } from '@playwright/test';
import { PASSWORD, newEmail } from './accounts';
import { API, Published, adminToken, post, publish, unique } from './catalog';

export async function onSale(
  request: APIRequestContext,
  options: { stock?: number; price?: number; name?: string; token?: string } = {},
): Promise<Published> {
  const token = options.token ?? (await adminToken(request));
  const category = await post(request, token, 'admin/categories', { name: { en: unique('Home') } });
  return publish(request, token, {
    name: options.name ?? unique('Lantern'),
    categoryId: category.id,
    stock: options.stock ?? 5,
    price: options.price ?? 100,
  });
}

export interface Customer {
  email: string;
  token: string;
}

/** An account made without the browser. */
export async function customer(request: APIRequestContext): Promise<Customer> {
  const email = newEmail();
  const reply = await request.post(`${API}/auth/register`, {
    data: { fullName: 'Maya Cohen', email, password: PASSWORD },
    headers: { 'X-CSRF': '1' },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(201);
  return { email, token: ((await reply.json()) as { accessToken: string }).accessToken };
}

export async function cartOf(
  request: APIRequestContext,
  token: string,
): Promise<{ lines: { variantId: number; quantity: number; productName: string }[] }> {
  const reply = await request.get(`${API}/cart`, {
    headers: { Authorization: `Bearer ${token}` },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(200);
  return reply.json();
}

export async function variantOf(request: APIRequestContext, product: Published): Promise<number> {
  const reply = await request.get(`${API}/products/${product.slug}`, { ignoreHTTPSErrors: true });
  return ((await reply.json()) as { variants: { id: number }[] }).variants[0].id;
}

/** From the product page, as a visitor does it. */
export async function addToCart(page: Page, product: Published, quantity = 1): Promise<void> {
  await page.goto(`/products/${product.slug}`);
  for (let i = 1; i < quantity; i++) {
    await page.locator('app-add-to-cart [data-step=up]').click();
  }
  await page.getByTestId('add-to-cart').click();
  await expect(page.locator('app-toast-outlet').getByText('Added to your cart')).toBeVisible();
}

export const lines = (page: Page) => page.getByTestId('cart-line');
export const line = (page: Page, product: Published) =>
  lines(page).filter({ hasText: product.name });
