// Variants with real stock for the inventory tests, made through the administration API.
import { APIRequestContext } from '@playwright/test';
import { API, post, unique } from './catalog';

export interface Stocked {
  variantId: number;
  name: string;
  sku: string;
}

export async function stocked(
  request: APIRequestContext,
  token: string,
  stock: number,
  name: { en: string; ar?: string; he?: string } = { en: unique('Carafe') },
): Promise<Stocked> {
  const category = await post(request, token, 'admin/categories', { name: { en: unique('Glass') } });
  const product = await post(request, token, 'admin/products', { name, categoryId: category.id });
  const sku = unique('INV').replace(/\s/g, '-');
  const variant = await post(request, token, `admin/products/${product.id}/variants`, {
    sku,
    price: 90,
    optionValueIds: [],
    initialStock: stock,
  });
  return { variantId: variant.id, name: name.en, sku };
}

export const adjustByApi = (
  request: APIRequestContext,
  token: string,
  variantId: number,
  quantityChange: number,
  note = 'Changed elsewhere',
) =>
  post(request, token, `admin/inventory/${variantId}/adjustments`, {
    quantityChange,
    note,
    clientRequestId: crypto.randomUUID(),
  });

export async function history(
  request: APIRequestContext,
  token: string,
  variantId: number,
): Promise<{ quantityChange: number; quantityAfter: number; type: string }[]> {
  const reply = await request.get(`${API}/admin/inventory/${variantId}/movements?pageSize=100`, {
    headers: { Authorization: `Bearer ${token}` },
    ignoreHTTPSErrors: true,
  });
  return ((await reply.json()) as { items: [] }).items;
}
