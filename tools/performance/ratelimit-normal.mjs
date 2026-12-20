// Behaviour under the SHIPPED rate limits (nothing raised). Local, synthetic, throwaway database only.
//
// The load generator acts as a trusted reverse proxy: it connects from loopback and sets X-Forwarded-For, so the API
// (started with ForwardedHeaders__KnownProxies=127.0.0.1,::1) sees many independent clients, as it would behind a proxy.
//
// Usage: PERF_DB=ECommerce_Test_PerfAudit node ratelimit-normal.mjs --trusted http://localhost:5090 --untrusted http://localhost:5091 --variant 2 --out file.json
//   --trusted   API that trusts loopback as a proxy        --untrusted   API with no trusted proxy (header must be ignored)
//
//  P1 independent clients: C clients, each below 300 req/min on the catalog, all at once -> expect no 429
//  P2 one client over the limit, with a bystander client at the same time -> offender 429s, bystander none
//  P3 recovery: after the window the offender is served again
//  P4 authentication limits: 5 sign-ins/min per address+email: the sixth is 429; another email from the same address is not affected
//  P5 normal shopping: N customers (register, sign in, cart, quote, order, read orders) at human pace -> no 429, all orders 201
//  P6 untrusted API: forged, distinct X-Forwarded-For on every request must NOT create new partitions -> 429 after the limit
import http from 'node:http';
import fs from 'node:fs';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const T = new URL(arg('trusted', 'http://localhost:5090'));
const U = arg('untrusted') ? new URL(arg('untrusted')) : null;
for (const u of [T, U].filter(Boolean)) { requireLocalTarget(u.href); await verifyTestDatabase(u.href, arg('db', process.env.PERF_DB)); }
const VARIANT = Number(arg('variant', 2));
const CLIENTS = Number(arg('clients', 150));
const SHOPPERS = Number(arg('shoppers', 30));
const OUT = arg('out', '');
const agent = new http.Agent({ keepAlive: true, maxSockets: 500 });
const run = Math.random().toString(36).slice(2, 8);
const ip = (n) => `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;

const call = (base, method, path, { body, token, xff, headers = {} } = {}) => new Promise((resolve) => {
  const t0 = performance.now(); const data = body ? JSON.stringify(body) : null;
  const req = http.request({ agent, host: base.hostname, port: base.port, path: '/api/v1/' + path, method, timeout: 30000,
    headers: { 'X-CSRF': '1', ...(xff ? { 'X-Forwarded-For': xff } : {}), ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', (c) => s += c);
    res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } resolve({ status: res.statusCode, json: j, ms: performance.now() - t0, retryAfter: res.headers['retry-after'] }); });
  });
  req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout', ms: performance.now() - t0 }); });
  req.on('error', () => resolve({ status: 'error', ms: performance.now() - t0 }));
  if (data) req.write(data); req.end();
});
const tally = (rs) => rs.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {});
const lat = (rs) => ({ p50: +pct(rs.map((r) => r.ms), .5).toFixed(0), p95: +pct(rs.map((r) => r.ms), .95).toFixed(0), p99: +pct(rs.map((r) => r.ms), .99).toFixed(0) });
const res = { run, clients: CLIENTS, shoppers: SHOPPERS, config: 'shipped rate limits (nothing overridden); trusted proxy = loopback', phases: {} };
const log = (k, v) => { res.phases[k] = v; console.log(k, JSON.stringify(v)); };

// P1
{
  const all = []; const perSecond = 4; const seconds = 60; const t0 = Date.now();
  await Promise.all(Array.from({ length: CLIENTS }, async (_, c) => {
    const x = ip(1000 + c);
    for (let s = 0; s < seconds; s++) {
      const tick = t0 + s * 1000; const wait = tick - Date.now(); if (wait > 0) await sleep(wait);
      for (let k = 0; k < perSecond; k++) all.push(await call(T, 'GET', `products?pageSize=12&page=${1 + ((c + s + k) % 20)}`, { xff: x, headers: { 'Accept-Language': 'en' } }));
    }
  }));
  log('P1_independent_clients', { clients: CLIENTS, perClientPerMinute: perSecond * seconds, requests: all.length, rps: +(all.length / seconds).toFixed(0), status: tally(all), ...lat(all) });
}
await sleep(65000);   // let every window pass

// P2 + P3
const offender = ip(5000), bystander = ip(5001);
{
  const off = [], by = []; const t0 = Date.now(); const seconds = 20;
  await Promise.all([
    (async () => { for (let s = 0; s < seconds; s++) { const w = t0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); const b = []; for (let k = 0; k < 20; k++) b.push(call(T, 'GET', 'products?pageSize=12', { xff: offender })); off.push(...await Promise.all(b)); } })(),
    (async () => { for (let s = 0; s < seconds; s++) { const w = t0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); for (let k = 0; k < 2; k++) by.push(await call(T, 'GET', 'products?pageSize=12', { xff: bystander })); } })(),
  ]);
  log('P2_offender_20rps_for_20s', { requests: off.length, status: tally(off), retryAfterSeen: off.some((r) => r.retryAfter) });
  log('P2_bystander_at_same_time', { requests: by.length, status: tally(by), ...lat(by) });
  await sleep(65000);
  const after = await Promise.all(Array.from({ length: 5 }, () => call(T, 'GET', 'products?pageSize=12', { xff: offender })));
  log('P3_offender_after_window', { status: tally(after) });
}

// P4
{
  const email = `rl-${run}-a@example.test`, other = `rl-${run}-b@example.test`, pw = 'Perf-Audit-Pass-123!', x = ip(6000);
  await call(T, 'POST', 'auth/register', { body: { fullName: 'RL A', email, password: pw }, xff: x });
  await call(T, 'POST', 'auth/register', { body: { fullName: 'RL B', email: other, password: pw }, xff: x });
  const attempts = [];
  for (let i = 0; i < 8; i++) attempts.push(await call(T, 'POST', 'auth/login', { body: { email, password: pw + 'x' }, xff: x }));
  const otherEmail = await call(T, 'POST', 'auth/login', { body: { email: other, password: pw }, xff: x });
  const otherClient = await call(T, 'POST', 'auth/login', { body: { email: other, password: pw }, xff: ip(6001) });
  log('P4_login_limit', { sameEmailAttempts: tally(attempts), sameAddressOtherEmail: otherEmail.status, otherAddress: otherClient.status });
}

// P5
{
  const flows = []; const failures = [];
  await Promise.all(Array.from({ length: SHOPPERS }, async (_, i) => {
    const x = ip(7000 + i), email = `rl-${run}-s${i}@example.test`, pw = 'Perf-Audit-Pass-123!'; const t0 = performance.now(); const rs = [];
    const step = async (...a) => { const r = await call(T, ...a); rs.push(r); await sleep(500 + Math.random() * 1000); return r; };
    await step('POST', 'auth/register', { body: { fullName: `RL ${i}`, email, password: pw }, xff: x });
    const l = await step('POST', 'auth/login', { body: { email, password: pw }, xff: x }); const token = l.json?.accessToken;
    if (!token) { failures.push({ i, login: l.status }); return; }
    await step('GET', 'products?pageSize=12', { xff: x, token });
    const a = await step('POST', 'me/addresses', { body: { label: 'Home', recipientName: 'RL', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, token, xff: x });
    await step('POST', 'cart/items', { body: { variantId: VARIANT, quantity: 1 }, token, xff: x });
    const q = await step('POST', 'checkout/quote', { body: {}, token, xff: x });
    const o = await step('POST', 'orders', { body: { addressId: a.json?.id, paymentMethod: 'CashOnDelivery', expectedTotal: q.json?.total }, token, xff: x, headers: { 'Idempotency-Key': crypto.randomUUID() } });
    await step('GET', 'orders', { token, xff: x });
    flows.push({ ms: performance.now() - t0, order: o.status, statuses: rs.map((r) => r.status) });
  }));
  const all = flows.flatMap((f) => f.statuses);
  log('P5_normal_shopping', { shoppers: SHOPPERS, completedFlows: flows.length, setupFailures: failures, ordersCreated: flows.filter((f) => f.order === 201).length, requestStatus: tally(all.map((s) => ({ status: s }))), flowMs: lat(flows) });
}

// P6
if (U) {
  const rs = []; for (let i = 0; i < 400; i++) rs.push(await call(U, 'GET', 'products?pageSize=12', { xff: ip(9000 + i) }));
  log('P6_forged_headers_untrusted_api', { requests: rs.length, status: tally(rs), note: 'distinct forged X-Forwarded-For on every request; the API has no trusted proxy' });
}

if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 2));
console.log('done');
