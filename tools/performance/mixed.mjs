// Mixed workload: anonymous visitors, signed-in customers (cart, quote, orders, some placed) and an administrator, in one run.
// Usage: node mixed.mjs --pid <apiPid> --vus 100 --seconds 60 --variant 2 --out file.json [--visitors 70 --customers 25 --admins 5]
// Closed loop. Per-class p50/p95/p99 and status counts (429 counted apart). Throwaway database only.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { requireLocalTarget, verifyTestDatabase, ResourceGuard } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090'));
const VUS = Number(arg('vus', 100)); const SECONDS = Number(arg('seconds', 60)); const VARIANT = Number(arg('variant', 2));
const SHARE = { visitor: Number(arg('visitors', 70)), customer: Number(arg('customers', 25)), admin: Number(arg('admins', 5)) };
const PID = Number(arg('pid', 0)); const OUT = arg('out', ''); const MIN_FREE_MB = Number(arg('minfree', 300));
const ADMIN = { email: process.env.PERF_ADMIN_EMAIL || 'perf-admin@example.test', password: process.env.PERF_ADMIN_PASSWORD };
requireLocalTarget(BASE.href);
const DBCHK = await verifyTestDatabase(BASE.href, arg('db', process.env.PERF_DB)); console.log('target database verified:', DBCHK.db, DBCHK.products, 'products');
// Deterministic workload: --seed N makes the random choices repeatable (mulberry32); default is a fixed seed too.
let seed = Number(arg('seed', 12345)) >>> 0;
Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const agent = new http.Agent({ keepAlive: true, maxSockets: 2000 });

const call = (method, path, body, token, headers = {}) => new Promise((resolve) => {
  const t0 = performance.now(); const data = body ? JSON.stringify(body) : null;
  const req = http.request({ agent, host: BASE.hostname, port: BASE.port, path: '/api/v1/' + path, method, timeout: 15000,
    headers: { 'X-CSRF': '1', ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', (c) => s += c);
    res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } const ck = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).find((c) => c.startsWith('__Secure-rt=')); resolve({ status: res.statusCode, json: j, ms: performance.now() - t0, cookie: ck }); });
  });
  req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout', ms: performance.now() - t0 }); });
  req.on('error', () => resolve({ status: 'error', ms: performance.now() - t0 }));
  if (data) req.write(data); req.end();
});

// Session lifecycle: the access token is renewed through the refresh cookie shortly before it expires and once more after a
// 401 (the request is retried once, never in a loop). One refresh at a time per session, so the rotating cookie is never raced.
const life = { refreshes: 0, refreshFailures: 0, retriedAfter401: 0, stillUnauthorized: 0 };
const expOf = (t) => { try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).exp * 1000; } catch { return 0; } };
class Session {
  constructor(login) { this.token = login.json.accessToken; this.cookie = login.cookie; this.exp = expOf(this.token); this.inflight = null; }
  refresh() {
    return this.inflight ||= (async () => {
      const r = await call('POST', 'auth/refresh', null, null, { Cookie: this.cookie });
      if (r.status === 200 && r.json?.accessToken) { this.token = r.json.accessToken; this.exp = expOf(this.token); if (r.cookie) this.cookie = r.cookie; life.refreshes++; }
      else life.refreshFailures++;
      this.inflight = null;
    })();
  }
  async call(method, path, body, headers) {
    if (this.exp && Date.now() > this.exp - 60000) await this.refresh();
    let r = await call(method, path, body, this.token, headers);
    if (r.status === 401) { life.retriedAfter401++; await this.refresh(); r = await call(method, path, body, this.token, headers); if (r.status === 401) life.stillUnauthorized++; }
    return r;
  }
}
const nV = Math.round(VUS * SHARE.visitor / 100), nA = Math.max(1, Math.round(VUS * SHARE.admin / 100)), nC = Math.max(1, VUS - nV - nA);
const pw = 'Perf-Audit-Pass-123!'; const run = Date.now().toString(36);
const login = await call('POST', 'auth/login', ADMIN);
if (!login.json?.accessToken) { console.log('admin sign-in failed', login.status); process.exit(1); }
const adminSession = new Session(login);
const customers = []; let next = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < nC) {
    const i = next++; const email = `mix-${run}-${i}@example.test`;
    await call('POST', 'auth/register', { fullName: `Mix ${i}`, email, password: pw });
    const l = await call('POST', 'auth/login', { email, password: pw });
    const a = await call('POST', 'me/addresses', { label: 'Home', recipientName: 'Mix', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, l.json?.accessToken);
    if (l.json?.accessToken && a.json?.id) customers.push({ session: new Session(l), addressId: a.json.id });
  }
}));
console.log(`setup: ${customers.length}/${nC} customers; visitors ${nV}, customers ${nC}, admins ${nA}`);
const first = await call('GET', 'products?pageSize=24');
const slugs = first.json.items.map((x) => x.slug);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const stats = { visitor: {}, customer: {}, admin: {} }; const st = { visitor: {}, customer: {}, admin: {} };
const ops = {}; const codes = {}; const incidents = [];
const rec = (cls, name, r) => { if (r.status !== 200 && r.status !== 201 && incidents.length < 400) incidents.push({ s: Math.round((performance.now() - t0) / 1000), cls, name, status: r.status, ms: Math.round(r.ms ?? 0) }); const o = ((ops[cls] ||= {})[name] ||= {}); o[r.status] = (o[r.status] || 0) + 1; if (r.status === 409) { const c = r.json?.code ?? 'no-code'; ((codes[cls] ||= {})[name] ||= {})[c] = (codes[cls][name][c] || 0) + 1; } st[cls][r.status] = (st[cls][r.status] || 0) + 1; if (r.status === 200 || r.status === 201) (stats[cls][name] ||= []).push(r.ms); };
let placed = 0; let end = performance.now() + SECONDS * 1000;
let minFree = Infinity; const mf = setInterval(() => { minFree = Math.min(minFree, os.freemem() / 1048576); }, 500);
const guard = new ResourceGuard({ minFreeMb: MIN_FREE_MB, onAbort: () => { end = 0; } }).start();
const cpu = () => { try { return Number(execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${PID}).CPU`]).toString().trim().replace(',', '.')); } catch { return null; } };
const c0 = PID ? cpu() : null; const t0 = performance.now();
const visitor = async () => { while (performance.now() < end) {
  const r = Math.random();
  const [n, p] = r < .1 ? ['store', 'store'] : r < .2 ? ['categories', 'categories'] : r < .55 ? ['list', `products?pageSize=24&page=${1 + Math.floor(Math.random() * 20)}`] : r < .7 ? ['search', `products?q=Product%20${1 + Math.floor(Math.random() * 500)}`] : ['detail', `products/${pick(slugs)}`];
  rec('visitor', n, await call('GET', p)); } };
const customer = async (c) => { while (performance.now() < end) {
  rec('customer', 'me', await c.session.call('GET', 'me', null));
  rec('customer', 'add to cart', await c.session.call('POST', 'cart/items', { variantId: VARIANT, quantity: 1 }));
  rec('customer', 'cart', await c.session.call('GET', 'cart', null));
  const q = await c.session.call('POST', 'checkout/quote', {}); rec('customer', 'quote', q);
  if (q.status === 200 && Math.random() < 0.25) {
    const o = await c.session.call('POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', expectedTotal: q.json.total }, { 'Idempotency-Key': crypto.randomUUID() });
    rec('customer', 'place order', o); if (o.status === 201) placed++;
  }
  rec('customer', 'my orders', await c.session.call('GET', 'orders', null)); } };
const admin = async () => { while (performance.now() < end) {
  rec('admin', 'dashboard', await adminSession.call('GET', 'admin/dashboard', null));
  rec('admin', 'product list', await adminSession.call('GET', 'admin/products?pageSize=20', null));
  rec('admin', 'orders list', await adminSession.call('GET', 'admin/orders?pageSize=20', null)); } };
// Instruments: event-loop delay of this generator (tells a generator stall from a server stall), a probe that asks for an
// uncached catalog page twice a second, and a restock of the ordered variant so that checkout keeps working all run long.
const lag = monitorEventLoopDelay({ resolution: 20 }); lag.enable();
const probe = []; let probing = true;
(async () => { for (let i = 0; probing; i++) { const r = await call('GET', `products?pageSize=1&q=probe${i}`); probe.push({ s: Math.round((performance.now() - t0) / 1000), ms: Math.round(r.ms), status: r.status }); await new Promise((x) => setTimeout(x, 500)); } })();
let restocks = 0;
if (OUT) setInterval(() => { try { fs.writeFileSync(OUT + '.partial', JSON.stringify({ at: new Date().toISOString(), elapsedS: Math.round((performance.now() - t0) / 1000), operations: ops, incidents, restocks, probeOver1s: probe.filter((x) => x.ms > 1000).length, probeN: probe.length, life }, null, 1)); } catch { } }, 60000).unref();
const restock = async () => { while (performance.now() < end) { await new Promise((x) => setTimeout(x, 15000));
  const r = await adminSession.call('POST', `admin/inventory/${VARIANT}/adjustments`, { quantityChange: 300, note: 'perf restock', clientRequestId: crypto.randomUUID() }); if (r.status === 200 || r.status === 201) restocks++; } };
await Promise.all([restock(), ...Array.from({ length: nV }, visitor), ...customers.map(customer), ...Array.from({ length: nA }, admin)]);
probing = false; lag.disable(); clearInterval(mf); guard.stop();
const wall = (performance.now() - t0) / 1000; const c1 = PID ? cpu() : null;
const pc = (a, p) => { a.sort((x, y) => x - y); return Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))] * 10) / 10; };
const out = { at: new Date().toISOString(), vus: VUS, seconds: Math.round(wall), customersReady: customers.length, ordersPlaced: placed, minFreeMb: Math.round(minFree), resources: guard.summary(), operations: ops, conflictCodes: codes, database: DBCHK, restocks, incidents,
  generatorLoopDelayMs: { p50: +(lag.percentile(50) / 1e6).toFixed(1), p99: +(lag.percentile(99) / 1e6).toFixed(1), max: +(lag.max / 1e6).toFixed(1) },
  probe: { n: probe.length, over1s: probe.filter((x) => x.ms > 1000).length, over5s: probe.filter((x) => x.ms > 5000).length, max: Math.max(...probe.map((x) => x.ms)), slow: probe.filter((x) => x.ms > 1000).slice(0, 40) },
  apiCpuPct: c0 != null && c1 != null ? Math.round((c1 - c0) / wall / os.cpus().length * 1000) / 10 : null, classes: {} };
let total = 0;
for (const cls of Object.keys(st)) {
  const n = Object.values(st[cls]).reduce((s, v) => s + v, 0); total += n;
  out.classes[cls] = { requests: n, status: st[cls], endpoints: Object.fromEntries(Object.entries(stats[cls]).map(([k, v]) => [k, { n: v.length, p50: pc(v, .5), p95: pc(v, .95), p99: pc(v, .99) }])) };
}
out.rps = Math.round(total / wall);
out.sessionLifecycle = life; out.seed = Number(arg('seed', 12345));
console.log(JSON.stringify(out, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
