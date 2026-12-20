// Cache invalidation race: background readers hammer one public product page while an administrator changes its price
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';
// N times. After every successful PUT returns, fresh reads must show the new price. A read that returns an older price
// AFTER the PUT completed is a violation (stale data after a write the application knows about). Local targets only.
// Needs PERF_ADMIN_EMAIL / PERF_ADMIN_PASSWORD. Throwaway database only.
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://localhost:5090/api/v1');
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(base)) { console.error('refusing non-local target'); process.exit(2); }
requireLocalTarget(base);
await verifyTestDatabase(base, arg('db', process.env.PERF_DB));
const N = +arg('updates', 150), readers = +arg('readers', 16), productId = +arg('product', 7);
const H = { 'Content-Type': 'application/json', 'X-CSRF': '1' };
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return null; } };
const login = await j(await fetch(`${base}/auth/login`, { method: 'POST', headers: H, body: JSON.stringify({ email: process.env.PERF_ADMIN_EMAIL, password: process.env.PERF_ADMIN_PASSWORD }) }));
const A = { ...H, Authorization: `Bearer ${login.accessToken}` };
let product = await j(await fetch(`${base}/admin/products/${productId}`, { headers: A }));
let variant = product.variants[0];
const slug = product.slug;
let stop = false, readerCount = 0;
const bg = [...Array(readers)].map(async () => { while (!stop) { const r = await fetch(`${base}/products/${slug}`); await r.arrayBuffer(); readerCount++; } });
let violations = 0, staleDetails = [], failures = 0;
for (let i = 1; i <= N; i++) {
  const price = 1000 + i;
  const r = await fetch(`${base}/admin/products/${productId}/variants/${variant.id}`, { method: 'PUT', headers: A,
    body: JSON.stringify({ sku: variant.sku, price, isActive: true, rowVersion: variant.rowVersion }) });
  const body = await j(r);
  if (r.status !== 200) { failures++; product = await j(await fetch(`${base}/admin/products/${productId}`, { headers: A })); variant = product.variants[0]; continue; }
  variant = body;
  const reads = await Promise.all([...Array(8)].map(async () => { const x = await j(await fetch(`${base}/products/${slug}`)); return x.variants[0].price; }));
  const stale = reads.filter((p) => p !== price);
  if (stale.length) { violations++; if (staleDetails.length < 5) staleDetails.push({ update: i, expected: price, got: stale }); }
}
stop = true; await Promise.all(bg);
const out = { updates: N, readers, backgroundReads: readerCount, updateFailures: failures, staleAfterWriteViolations: violations, staleDetails };
console.log(JSON.stringify(out));
