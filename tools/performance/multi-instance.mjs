// Two API instances on one throwaway database (same signing key, separate process-local caches and rate limiters).
// Usage: PERF_DB=ECommerce_Test_PerfAudit PERF_ADMIN_PASSWORD=... node multi-instance.mjs --a http://localhost:5090 --b http://localhost:5091 --variant 2 --out file.json
// Checks: a token and a refresh cookie issued by one instance work on the other; an oversell race and a coupon race with
// the buyers split across both instances; how long the second instance shows an old price after a change made on the first
// (the output cache is per process; only its 10 s lifetime bounds this). Local, synthetic data only.
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const A = new URL(arg('a', 'http://localhost:5090')); const B = new URL(arg('b', 'http://localhost:5091'));
const DB = arg('db', process.env.PERF_DB);
for (const u of [A, B]) { requireLocalTarget(u.href); await verifyTestDatabase(u.href, DB); }
const VARIANT = Number(arg('variant', 2)); const STOCK = Number(arg('stock', 25)); const N = Number(arg('customers', 60)); const LIMIT = Number(arg('limit', 10));
const OUT = arg('out', '');
const agent = new http.Agent({ keepAlive: true, maxSockets: 1000 });
const sql = (q) => execFileSync('sqlcmd', ['-S', '.', '-E', '-C', '-I', '-d', DB, '-h', '-1', '-W', '-Q', 'SET NOCOUNT ON;' + q], { encoding: 'utf8' }).trim();

const call = (base, method, path, body, token, headers = {}) => new Promise((resolve) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request({ agent, host: base.hostname, port: base.port, path: '/api/v1/' + path, method, timeout: 30000,
    headers: { 'X-CSRF': '1', ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', (c) => s += c);
    res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } const ck = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).find((c) => c.startsWith('__Secure-rt=')); resolve({ status: res.statusCode, json: j, cookie: ck }); });
  });
  req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout' }); }); req.on('error', () => resolve({ status: 'error' }));
  if (data) req.write(data); req.end();
});
const tally = (rs) => rs.reduce((o, r) => { const k = r.status + (r.json?.code ? ':' + r.json.code : ''); o[k] = (o[k] || 0) + 1; return o; }, {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inst = (i) => (i % 2 === 0 ? A : B);
const run = Date.now().toString(36); const pw = 'Perf-Audit-Pass-123!';
const result = { at: new Date().toISOString(), database: DB, instances: [A.host, B.host] };

// 1. Session consistency
const login = await call(A, 'POST', 'auth/login', { email: 'perf-admin@example.test', password: process.env.PERF_ADMIN_PASSWORD });
const admin = login.json?.accessToken;
if (!admin) { console.error('admin sign-in failed', login.status); process.exit(1); }
const onB = await call(B, 'GET', 'admin/orders?pageSize=1', null, admin);
const refreshOnB = await call(B, 'POST', 'auth/refresh', null, null, { Cookie: login.cookie });
const oldOnA = await call(A, 'POST', 'auth/refresh', null, null, { Cookie: login.cookie });
const newOnA = await call(A, 'POST', 'auth/refresh', null, null, { Cookie: refreshOnB.cookie });
result.session = { tokenFromAUsedOnB: onB.status, cookieFromARefreshedOnB: refreshOnB.status, oldCookieThenRefreshedOnA: oldOnA.status, newCookieFromBUsedOnA: newOnA.status };
const adminToken = newOnA.json?.accessToken ?? refreshOnB.json?.accessToken ?? admin;

async function customers(n, prefix) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (next < n) {
    const i = next++; const email = `${prefix}-${run}-${i}@example.test`; const base = inst(i);
    await call(base, 'POST', 'auth/register', { fullName: `Multi ${i}`, email, password: pw });
    const t = (await call(inst(i + 1), 'POST', 'auth/login', { email, password: pw })).json?.accessToken; // sign in on the other instance
    const a = await call(base, 'POST', 'me/addresses', { label: 'Home', recipientName: 'Multi', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, t);
    const c = await call(inst(i + 1), 'POST', 'cart/items', { variantId: VARIANT, quantity: 1 }, t);
    if (t && a.json?.id && c.status === 200) out.push({ token: t, addressId: a.json.id });
  } }));
  return out;
}
async function setStock(target) {
  const cur = Number(sql(`SELECT Quantity FROM InventoryItems WHERE VariantId=${VARIANT}`));
  if (cur !== target) await call(A, 'POST', `admin/inventory/${VARIANT}/adjustments`, { quantityChange: target - cur, note: 'multi-instance test', clientRequestId: crypto.randomUUID() }, adminToken);
  return Number(sql(`SELECT Quantity FROM InventoryItems WHERE VariantId=${VARIANT}`));
}

// 2. Oversell across instances
result.stockSet = await setStock(STOCK);
const cs = await customers(N, 'oversell');
const placed = await Promise.all(cs.map(async (c, i) => {
  const base = inst(i);
  const q = await call(base, 'POST', 'checkout/quote', {}, c.token);
  if (q.status !== 200) return { status: 'quote_' + q.status, json: q.json };
  return call(base, 'POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': crypto.randomUUID() });
}));
result.oversell = { stock: STOCK, buyers: cs.length, outcomes: tally(placed), created: placed.filter((r) => r.status === 201).length, stockAfter: Number(sql(`SELECT Quantity FROM InventoryItems WHERE VariantId=${VARIANT}`)) };

// 3. Coupon across instances
await setStock(1000);
const code = ('MI' + crypto.randomUUID().replace(/-/g, '').slice(0, 8)).toUpperCase();
await call(A, 'POST', 'admin/coupons', { code, type: 'Percent', value: 10, minSubtotal: null, usageLimit: LIMIT, startsAt: new Date(Date.now() - 864e5).toISOString(), endsAt: new Date(Date.now() + 30 * 864e5).toISOString(), isActive: true, rowVersion: null }, adminToken);
const cc = await customers(Math.min(N, 40), 'coupon');
const coupon = await Promise.all(cc.map(async (c, i) => {
  const base = inst(i);
  const q = await call(base, 'POST', 'checkout/quote', { couponCode: code }, c.token);
  if (q.status !== 200) return { status: 'quote_' + q.status, json: q.json };
  return call(base, 'POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', couponCode: code, expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': crypto.randomUUID() });
}));
result.coupon = { limit: LIMIT, buyers: cc.length, outcomes: tally(coupon), redeemedInDb: Number(sql(`SELECT RedeemedCount FROM Coupons WHERE Code='${code}'`)) };

// 4. Cache staleness across instances
const listed = await call(B, 'GET', 'products?pageSize=1');
const slug = listed.json?.items?.[0]?.slug;
const detail = async (base) => (await call(base, 'GET', `products/${slug}`)).json;
const before = await detail(B); await detail(A);
const vid = before.variants[0].id; const oldPrice = before.variants[0].price;
const adminDetail = (await call(A, 'GET', `admin/products/${before.id}`, null, adminToken)).json;
const variant = adminDetail.variants.find((v) => v.id === vid);
const newPrice = oldPrice + 1.5;
const put = await call(A, 'PUT', `admin/products/${before.id}/variants/${vid}`, { sku: variant.sku, price: newPrice, isActive: true, rowVersion: variant.rowVersion }, adminToken);
const t0 = Date.now(); const seenA = (await detail(A)).variants[0].price === newPrice;
let staleMs = null;
for (let i = 0; i < 120; i++) { if ((await detail(B)).variants[0].price === newPrice) { staleMs = Date.now() - t0; break; } await sleep(250); }
result.cache = { priceUpdate: put.status, oldPrice, newPrice, instanceThatWroteShowsNewAtOnce: seenA, otherInstanceShowsNewAfterMs: staleMs, note: 'bounded by Catalog:CacheSeconds (10 s default); invalidation does not cross processes' };
if (put.status === 200) await call(A, 'PUT', `admin/products/${before.id}/variants/${vid}`, { sku: variant.sku, price: oldPrice, isActive: true, rowVersion: put.json?.rowVersion ?? (await call(A, 'GET', `admin/products/${before.id}`, null, adminToken)).json.variants.find((v) => v.id === vid).rowVersion }, adminToken);

console.log(JSON.stringify(result, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
process.exit(0);
