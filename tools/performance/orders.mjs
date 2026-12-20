// Concurrent checkout against ONE hot variant (oversell test). Synthetic customers, throwaway database only.
// Usage: node orders.mjs --base http://localhost:5090 --variant <id> --customers 200 --out file.json [--dup 1]
// Phase 1 creates customers with a one-line cart (register, sign in, address, add to cart), 8 at a time.
// Phase 2 releases every customer at once: quote, then place the order (and, with --dup, a second concurrent
// request with the SAME Idempotency-Key). Counts are verified afterwards in SQL by orders-verify.sql.
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090'));
requireLocalTarget(BASE.href);
await verifyTestDatabase(BASE.href, arg('db', process.env.PERF_DB));
const VARIANT = Number(arg('variant'));
const N = Number(arg('customers', 100));
const QTY = Number(arg('qty', 1));
const DUP = Number(arg('dup', 0));
const OUT = arg('out', '');
const agent = new http.Agent({ keepAlive: true, maxSockets: 1000 });

const call = (method, path, body, token, headers = {}) => new Promise((resolve) => {
  const t0 = performance.now(); const data = body ? JSON.stringify(body) : null;
  const req = http.request({ agent, host: BASE.hostname, port: BASE.port, path: '/api/v1/' + path, method, timeout: 30000,
    headers: { 'X-CSRF': '1', ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', (c) => s += c);
    res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } resolve({ status: res.statusCode, json: j, ms: performance.now() - t0 }); });
  });
  req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout', ms: performance.now() - t0 }); });
  req.on('error', () => resolve({ status: 'error', ms: performance.now() - t0 }));
  if (data) req.write(data); req.end();
});

const run = Date.now().toString(36);
const customers = [];
let next = 0; const setupFail = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < N) {
    const i = next++; const email = `perf-${run}-${i}@example.test`; const password = 'Perf-Audit-Pass-123!';
    const r = await call('POST', 'auth/register', { fullName: `Perf ${i}`, email, password });
    const l = await call('POST', 'auth/login', { email, password });
    const token = l.json?.accessToken;
    if (!token) { setupFail.push({ i, reg: r.status, login: l.status }); continue; }
    const a = await call('POST', 'me/addresses', { label: 'Home', recipientName: 'Perf Customer', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, token);
    const c = await call('POST', 'cart/items', { variantId: VARIANT, quantity: QTY }, token);
    if (a.status !== 201 || c.status !== 200) { setupFail.push({ i, address: a.status, cart: c.status }); continue; }
    customers.push({ i, email, token, addressId: a.json.id });
  }
}));
console.log(`setup: ${customers.length}/${N} customers ready, ${setupFail.length} failed`);

const outcomes = {}; const times = []; const keys = new Set();
const start = performance.now();
await Promise.all(customers.map(async (c) => {
  const q = await call('POST', 'checkout/quote', {}, c.token);
  if (q.status !== 200) { const k = 'quote_' + q.status + ':' + (q.json?.code ?? ''); outcomes[k] = (outcomes[k] || 0) + 1; return; }
  const key = crypto.randomUUID(); keys.add(key);
  const place = () => call('POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': key });
  const rs = await Promise.all(Array.from({ length: 1 + DUP }, place));
  rs.forEach((r, idx) => { const k = (idx ? 'dup_' : '') + r.status + ':' + (r.json?.code ?? r.json?.reason ?? ''); outcomes[k] = (outcomes[k] || 0) + 1; if (!idx) times.push(r.ms); });
}));
const wall = (performance.now() - start) / 1000;
times.sort((a, b) => a - b);
const pc = (p) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * p))]);
const summary = { at: new Date().toISOString(), variant: VARIANT, customers: customers.length, qty: QTY, dup: DUP, wallSeconds: Math.round(wall * 100) / 100,
  ordersPerSecondAttempted: Math.round(customers.length / wall * 10) / 10, outcomes, p50: pc(.5), p95: pc(.95), p99: pc(.99), setupFail: setupFail.length, emails: `perf-${run}-%@example.test` };
console.log(JSON.stringify(summary));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(summary, null, 1));
