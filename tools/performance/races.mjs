// Concurrent write races on the throwaway database. Run after the soak, never beside it.
//  coupon : N customers order at once with ONE coupon that has a usage limit L  -> at most L orders carry it
//  cancel : N customers place an order, then 3 concurrent cancels each (customer x2 + administrator) -> stock returns once
// Usage: PERF_ADMIN_PASSWORD=... node races.mjs --variant 2 --customers 60 --limit 10 --out file.json
// Afterwards run tools/reconciliation/reconcile-orders.sql (33 rules) and the checks printed by this script.
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090'));
requireLocalTarget(BASE.href);
await verifyTestDatabase(BASE.href, arg('db', process.env.PERF_DB));
const VARIANT = Number(arg('variant', 2)); const N = Number(arg('customers', 60)); const LIMIT = Number(arg('limit', 10)); const OUT = arg('out', '');
const agent = new http.Agent({ keepAlive: true, maxSockets: 1000 });
const call = (method, path, body, token, headers = {}) => new Promise((resolve) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request({ agent, host: BASE.hostname, port: BASE.port, path: '/api/v1/' + path, method, timeout: 30000,
    headers: { 'X-CSRF': '1', ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', (c) => s += c); res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } resolve({ status: res.statusCode, json: j }); });
  });
  req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout' }); }); req.on('error', () => resolve({ status: 'error' }));
  if (data) req.write(data); req.end();
});
const tally = (rs) => rs.reduce((o, r) => { const k = r.status + (r.json?.code ? ':' + r.json.code : r.json?.reason ? ':' + r.json.reason : ''); o[k] = (o[k] || 0) + 1; return o; }, {});

const admin = (await call('POST', 'auth/login', { email: 'perf-admin@example.test', password: process.env.PERF_ADMIN_PASSWORD })).json?.accessToken;
const run = Date.now().toString(36); const pw = 'Perf-Audit-Pass-123!';
async function customers(n, prefix) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (next < n) {
    const i = next++; const email = `${prefix}-${run}-${i}@example.test`;
    await call('POST', 'auth/register', { fullName: `Race ${i}`, email, password: pw });
    const t = (await call('POST', 'auth/login', { email, password: pw })).json?.accessToken;
    const a = await call('POST', 'me/addresses', { label: 'Home', recipientName: 'Race', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, t);
    const c = await call('POST', 'cart/items', { variantId: VARIANT, quantity: 1 }, t);
    if (t && a.json?.id && c.status === 200) out.push({ token: t, addressId: a.json.id });
  } }));
  return out;
}
const result = { at: new Date().toISOString(), variant: VARIANT };

// 1. Coupon usage limit
const code = 'PERF' + run.toUpperCase();
const created = await call('POST', 'admin/coupons', { code, type: 'Percent', value: 10, minSubtotal: null, usageLimit: LIMIT, startsAt: new Date(Date.now() - 864e5).toISOString(), endsAt: new Date(Date.now() + 30 * 864e5).toISOString(), isActive: true, rowVersion: null }, admin);
result.couponCreated = created.status;
const cs = await customers(N, 'coupon');
const coupon = await Promise.all(cs.map(async (c) => {
  const q = await call('POST', 'checkout/quote', { couponCode: code }, c.token);
  if (q.status !== 200) return q;
  return call('POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', couponCode: code, expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': crypto.randomUUID() });
}));
result.coupon = { code, limit: LIMIT, customers: cs.length, outcomes: tally(coupon) };

// 2. Concurrent cancellation: every order is cancelled three ways at the same moment
const cc = await customers(N, 'cancel');
const placed = [];
await Promise.all(cc.map(async (c) => {
  const q = await call('POST', 'checkout/quote', {}, c.token);
  const o = await call('POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': crypto.randomUUID() });
  if (o.status === 201) placed.push({ c, number: o.json.orderNumber, version: null });
}));
const cancels = (await Promise.all(placed.flatMap((p) => [
  call('POST', `orders/${p.number}/cancel`, null, p.c.token),
  call('POST', `orders/${p.number}/cancel`, null, p.c.token),
  (async () => { const d = await call('GET', `admin/orders/${p.number}`, null, admin); return call('POST', `admin/orders/${p.number}/cancel`, { reason: 'perf race', rowVersion: d.json?.rowVersion }, admin); })(),
])));
result.cancel = { placed: placed.length, outcomes: tally(cancels) };
result.orderNumbers = { coupon: code, cancelPrefix: `cancel-${run}` };
console.log(JSON.stringify(result, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
