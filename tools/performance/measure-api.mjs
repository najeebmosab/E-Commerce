// Read endpoints: 20 warm-up requests, then 200 with 10 at a time; p50 and p95 (QUALITY_GATES.md).
// ADMIN_EMAIL and ADMIN_PASSWORD are read from the environment, for the administration lists.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // The local development certificate.
const API = 'https://localhost:7080/api/v1';
// Safety (Round 6 review): these tools sign in and load the API they point at. They never run against a target the caller did not name:
// set PERF_CONFIRM_TARGET to exactly the API address, and only for a throwaway test API, never ECommerce_Dev.
if (process.env.PERF_CONFIRM_TARGET !== API || !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(API)) { console.error('refusing: set PERF_CONFIRM_TARGET to ' + API + ' (local throwaway API only)'); process.exit(2); }

const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' },
  body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
});
const token = (await login.json()).accessToken;
const first = (await (await fetch(`${API}/products?pageSize=1`)).json()).items[0];

const cases = [
  ['categories', 'categories'],
  ['brands', 'brands'],
  ['store', 'store'],
  ['product list, first page', 'products?pageSize=24'],
  ['product list, last page', 'products?pageSize=24&page=21'],
  ['product list, filtered', 'products?category=main-2&minPrice=50&maxPrice=300&inStock=true&sort=price_asc'],
  ['product list, by name', 'products?sort=name&pageSize=24'],
  ['product list, search', 'products?q=Product%2012'],
  ['product detail', `products/${first.slug}`],
  ['picture', first.image.url.replace('/api/v1/', '')],
  ['admin product list', 'admin/products?pageSize=20', true],
  ['admin product search by SKU', 'admin/products?q=PERF-25', true],
  ['admin product', `admin/products/${first.id}`, true],
  ['admin categories', 'admin/categories', true],
  ['admin brands', 'admin/brands', true],
];

const rows = [];
for (const [name, path, admin] of cases) {
  const headers = admin ? { Authorization: `Bearer ${token}` } : {};
  const call = async () => {
    const start = performance.now();
    const reply = await fetch(`${API}/${path}`, { headers });
    await reply.arrayBuffer();
    if (!reply.ok) throw new Error(`${path}: ${reply.status}`);
    return performance.now() - start;
  };
  for (let i = 0; i < 20; i++) await call();
  const times = [];
  let left = 200;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (left-- > 0) times.push(await call());
  }));
  times.sort((a, b) => a - b);
  rows.push([name, Math.round(times[99]), Math.round(times[189])]);
}
console.log('| Request | p50 ms | p95 ms |\n|---|---|---|');
for (const row of rows) console.log(`| ${row.join(' | ')} |`);
