// Customers with an address and a full cart, for the Stage 07 tests, made without the browser.
import { APIRequestContext, Page, expect } from '@playwright/test';
import { API, Published } from './catalog';
import { Customer, customer, variantOf } from './shop';
import { signIn } from './accounts';

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function addAddress(request: APIRequestContext, token: string): Promise<void> {
  const reply = await request.post(`${API}/me/addresses`, {
    data: {
      label: 'Home',
      recipientName: 'Maya Cohen',
      phone: '0501234567',
      city: 'Haifa',
      street: 'Herzl',
      building: '12',
      isDefault: true,
    },
    headers: bearer(token),
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(201);
}

export async function fillCart(
  request: APIRequestContext,
  token: string,
  product: Published,
  quantity = 1,
): Promise<void> {
  const reply = await request.post(`${API}/cart/items`, {
    data: { variantId: await variantOf(request, product), quantity },
    headers: bearer(token),
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(200);
}

/** A customer with an address and `quantity` of the product in the cart. */
export async function shopper(
  request: APIRequestContext,
  product: Published,
  quantity = 1,
): Promise<Customer> {
  const account = await customer(request);
  await addAddress(request, account.token);
  await fillCart(request, account.token, product, quantity);
  return account;
}

/** Signs in through the page and comes back to where the visitor was going. */
export async function signInTo(page: Page, email: string, path: string): Promise<void> {
  await page.goto(`/sign-in?returnUrl=${encodeURIComponent(path)}`);
  await signIn(page, email);
  await expect(page).toHaveURL(path);
}

/** What the administration's inventory says is available for the product. */
export async function stockOf(request: APIRequestContext, token: string, product: Published): Promise<number> {
  const reply = await request.get(`${API}/admin/inventory?pageSize=20&q=${encodeURIComponent(product.name)}`, {
    headers: bearer(token),
    ignoreHTTPSErrors: true,
  });
  const page = (await reply.json()) as { items: { productName: string; quantity: number }[] };
  return page.items.find((item) => item.productName === product.name)!.quantity;
}

/** Places the order through the API, as the checkout page does, and returns its number. */
export async function placeOrder(
  request: APIRequestContext,
  token: string,
  method: 'CashOnDelivery' | 'Electronic',
): Promise<string> {
  const options = { headers: bearer(token), ignoreHTTPSErrors: true };
  const quote = (await (await request.post(`${API}/checkout/quote`, { data: {}, ...options })).json()) as {
    total: number;
  };
  const addresses = (await (await request.get(`${API}/me/addresses`, options)).json()) as { items: { id: number }[] };
  const reply = await request.post(`${API}/orders`, {
    data: { addressId: addresses.items[0].id, paymentMethod: method, couponCode: null, expectedTotal: quote.total },
    headers: { ...bearer(token), 'Idempotency-Key': crypto.randomUUID() },
    ignoreHTTPSErrors: true,
  });
  expect(reply.status()).toBe(201);
  return ((await reply.json()) as { orderNumber: string }).orderNumber;
}

/** Starts a payment and lets the simulator end it the given way. */
export async function simulate(
  request: APIRequestContext,
  token: string,
  orderNumber: string,
  scenario: string,
): Promise<void> {
  const options = { ignoreHTTPSErrors: true };
  const session = await request.post(`${API}/orders/${orderNumber}/payment-attempts`, {
    headers: { ...bearer(token), 'Idempotency-Key': crypto.randomUUID() },
    ...options,
  });
  expect(session.status()).toBe(201);
  const { sessionReference } = (await session.json()) as { sessionReference: string };
  const done = await request.post(`${API}/sim-gateway/sessions/${sessionReference}/complete`, {
    data: { scenario },
    headers: bearer(token),
    ...options,
  });
  expect(done.status()).toBe(202);
}
