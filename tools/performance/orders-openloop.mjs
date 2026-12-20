// Open-loop (arrival-rate) order throughput. Orders ARRIVE at a fixed rate whether or not earlier ones have finished, so
// queueing shows up as latency instead of being hidden by a closed loop. Synthetic customers, throwaway database only,
// local targets only. Needs PERF_ADMIN_EMAIL / PERF_ADMIN_PASSWORD (to give the test variants plenty of stock).
// node orders-openloop.mjs --rates 1,5,10,20 --seconds 30 --pool 120 --variants 150 --mode distributed|hot --out f.json
// Each arrival = one customer: add one line to the cart, quote, place the order (unique Idempotency-Key). A customer takes
// part in one order at a time; when every customer is busy the arrival is counted as `generatorDropped` (a generator limit,
// not an application failure). A level is "stable" when unexpected errors < 0.1 %, nothing was dropped and checkout p95 <= 1 s.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { requireLocalTarget, verifyTestDatabase, ResourceGuard } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090'));
requireLocalTarget(BASE.href);
const DBCHK = await verifyTestDatabase(BASE.href, arg('db', process.env.PERF_DB)); console.log('target database verified:', DBCHK.db, DBCHK.products, 'products');
let ABORTED = null; const guard = new ResourceGuard({ minFreeMb: Number(arg('minfree', 600)), onAbort: (w) => { ABORTED = w; } }).start();
const RATES = arg('rates', '1,5,10').split(',').map(Number), SECONDS = Number(arg('seconds', 30));
const POOL = Number(arg('pool', 120)), NVAR = Number(arg('variants', 150)), MODE = arg('mode', 'distributed'), OUT = arg('out', '');
const MIN_FREE_MB = Number(arg('minfree', 600));
const agent = new http.Agent({ keepAlive: true, maxSockets: 500 });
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
const pct = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const adminLogin = await call('POST', 'auth/login', { email: process.env.PERF_ADMIN_EMAIL, password: process.env.PERF_ADMIN_PASSWORD });
if (!adminLogin.json?.accessToken) { console.error('admin sign-in failed', adminLogin.status); process.exit(1); }
const adminToken = adminLogin.json.accessToken;
const variantIds = [];
for (let page = 1; variantIds.length < NVAR; page++) {
  const r = await call('GET', `admin/inventory?pageSize=100&page=${page}`, null, adminToken);
  const items = r.json?.items ?? []; if (!items.length) break;
  for (const it of items) if (variantIds.length < NVAR) variantIds.push(it.variantId);
}
const hot = variantIds.slice(0, 3);
for (const id of (MODE === 'hot' ? hot : variantIds)) {
  await call('POST', `admin/inventory/${id}/adjustments`, { quantityChange: 200000, note: 'perf stock', clientRequestId: crypto.randomUUID() }, adminToken);
}
console.log(`mode ${MODE}: ${variantIds.length} variants stocked`);

const pw = 'Perf-Audit-Pass-123!'; const run = Date.now().toString(36); const pool = []; let n = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (n < POOL) {
  const i = n++; const email = `ol-${run}-${i}@example.test`;
  await call('POST', 'auth/register', { fullName: `OL ${i}`, email, password: pw });
  const l = await call('POST', 'auth/login', { email, password: pw });
  const a = await call('POST', 'me/addresses', { label: 'Home', recipientName: 'OL', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, l.json?.accessToken);
  if (l.json?.accessToken && a.json?.id) pool.push({ email, token: l.json.accessToken, addressId: a.json.id, busy: false });
} }));
console.log(`pool: ${pool.length}/${POOL} customers`);
const cpuNow = () => os.loadavg?.()[0];
const levels = [];
for (const rate of RATES) {
  if (ABORTED) { console.log('abort: resource guard', ABORTED); break; }
  const st = { rate, offered: 0, generatorDropped: 0, created: 0, business: {}, unexpected: {}, flow: [], place: [] };
  const t0 = performance.now(), end = t0 + SECONDS * 1000; let inflight = 0, maxInflight = 0, i = 0;
  const flow = async (c) => {
    c.busy = true; inflight++; maxInflight = Math.max(maxInflight, inflight); const f0 = performance.now();
    try {
      const vid = MODE === 'hot' ? hot[i++ % hot.length] : variantIds[Math.floor(Math.random() * variantIds.length)];
      let r = await call('POST', 'cart/items', { variantId: vid, quantity: 1 }, c.token);
      if (r.status === 401) { const l = await call('POST', 'auth/login', { email: c.email, password: pw }); c.token = l.json?.accessToken; r = await call('POST', 'cart/items', { variantId: vid, quantity: 1 }, c.token); }
      if (r.status !== 200) { st.unexpected['cart_' + r.status] = (st.unexpected['cart_' + r.status] || 0) + 1; return; }
      const q = await call('POST', 'checkout/quote', {}, c.token);
      if (q.status !== 200) { const k = 'quote_' + q.status; (q.status === 409 || q.status === 422 ? st.business : st.unexpected)[k] = ((q.status === 409 || q.status === 422 ? st.business : st.unexpected)[k] || 0) + 1; return; }
      const p0 = performance.now();
      const o = await call('POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': crypto.randomUUID() });
      st.place.push(performance.now() - p0);
      if (o.status === 201) { st.created++; st.flow.push(performance.now() - f0); }
      else { const biz = o.status === 409 || o.status === 422; const m = biz ? st.business : st.unexpected; const k = 'order_' + o.status; m[k] = (m[k] || 0) + 1; }
    } finally { c.busy = false; inflight--; }
  };
  // Arrival schedule: the k-th order arrives at t0 + k/rate, independent of completions.
  for (let k = 0; performance.now() < end && !ABORTED; k++) {
    const due = t0 + (k * 1000) / rate; const wait = due - performance.now(); if (wait > 0) await sleep(wait);
    st.offered++;
    const c = pool.find((x) => !x.busy);
    if (!c) { st.generatorDropped++; continue; }
    flow(c);
  }
  while (inflight > 0) await sleep(50);
  const wall = (performance.now() - t0) / 1000;
  const unexpected = Object.values(st.unexpected).reduce((s, v) => s + v, 0);
  const lvl = { offeredPerSec: +(st.offered / SECONDS).toFixed(2), createdPerSec: +(st.created / wall).toFixed(2), offered: st.offered, created: st.created,
    generatorDropped: st.generatorDropped, business: st.business, unexpected: st.unexpected, maxInflight,
    checkoutFlowMs: { p50: Math.round(pct(st.flow, .5)), p95: Math.round(pct(st.flow, .95)), p99: Math.round(pct(st.flow, .99)) },
    placeOrderMs: { p50: Math.round(pct(st.place, .5)), p95: Math.round(pct(st.place, .95)), p99: Math.round(pct(st.place, .99)) },
    freeMb: Math.round(os.freemem() / 1048576) };
  lvl.stable = unexpected / Math.max(1, st.offered) < 0.001 && st.generatorDropped === 0 && lvl.placeOrderMs.p95 <= 1000 && st.created >= 0.98 * st.offered;
  levels.push(lvl); console.log(JSON.stringify({ rate, ...lvl }));
  if (!lvl.stable && (unexpected > 0 || st.created < 0.9 * st.offered) && !process.argv.includes('--continue')) { console.log('level not stable; stopping the ramp'); break; }
  await sleep(5000);
}
guard.stop();
const out = { at: new Date().toISOString(), resources: guard.summary(), database: DBCHK, mode: MODE, seconds: SECONDS, pool: pool.length, levels };
if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
