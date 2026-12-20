// Mixed workload: anonymous visitors, signed-in customers (cart, quote, orders, some placed) and an administrator, in one run.
// Usage: node mixed.mjs --pid <apiPid> --vus 100 --seconds 60 --variant 2 --out file.json [--visitors 70 --customers 25 --admins 5]
// Closed loop. Per-class p50/p95/p99 and status counts (429 counted apart). Throwaway database only.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090'));
const VUS = Number(arg('vus', 100)); const SECONDS = Number(arg('seconds', 60)); const VARIANT = Number(arg('variant', 2));
const SHARE = { visitor: Number(arg('visitors', 70)), customer: Number(arg('customers', 25)), admin: Number(arg('admins', 5)) };
const PID = Number(arg('pid', 0)); const OUT = arg('out', ''); const MIN_FREE_MB = Number(arg('minfree', 300));
const ADMIN = { email: process.env.PERF_ADMIN_EMAIL || 'perf-admin@example.test', password: process.env.PERF_ADMIN_PASSWORD };
const agent = new http.Agent({ keepAlive: true, maxSockets: 2000 });

const call = (method, path, body, token, headers = {}) => new Promise((resolve) => {
  const t0 = performance.now(); const data = body ? JSON.stringify(body) : null;
  const req = http.request({ agent, host: BASE.hostname, port: BASE.port, path: '/api/v1/' + path, method, timeout: 15000,
    headers: { 'X-CSRF': '1', ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }, (res) => {
    let s = ''; res.on('data', (c) => s += c);
    res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch { } resolve({ status: res.statusCode, json: j, ms: performance.now() - t0 }); });
  });
  req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout', ms: performance.now() - t0 }); });
  req.on('error', () => resolve({ status: 'error', ms: performance.now() - t0 }));
  if (data) req.write(data); req.end();
});

const nV = Math.round(VUS * SHARE.visitor / 100), nA = Math.max(1, Math.round(VUS * SHARE.admin / 100)), nC = Math.max(1, VUS - nV - nA);
const pw = 'Perf-Audit-Pass-123!'; const run = Date.now().toString(36);
const login = await call('POST', 'auth/login', ADMIN);
if (!login.json?.accessToken) { console.log('admin sign-in failed', login.status); process.exit(1); }
const adminToken = login.json.accessToken;
const customers = []; let next = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < nC) {
    const i = next++; const email = `mix-${run}-${i}@example.test`;
    await call('POST', 'auth/register', { fullName: `Mix ${i}`, email, password: pw });
    const l = await call('POST', 'auth/login', { email, password: pw });
    const a = await call('POST', 'me/addresses', { label: 'Home', recipientName: 'Mix', phone: '+972 50 000 0000', city: 'Haifa', street: 'HaNamal 12', building: '3', postalCode: '3100001' }, l.json?.accessToken);
    if (l.json?.accessToken && a.json?.id) customers.push({ token: l.json.accessToken, addressId: a.json.id });
  }
}));
console.log(`setup: ${customers.length}/${nC} customers; visitors ${nV}, customers ${nC}, admins ${nA}`);
const first = await call('GET', 'products?pageSize=24');
const slugs = first.json.items.map((x) => x.slug);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const stats = { visitor: {}, customer: {}, admin: {} }; const st = { visitor: {}, customer: {}, admin: {} };
const rec = (cls, name, r) => { st[cls][r.status] = (st[cls][r.status] || 0) + 1; if (r.status === 200 || r.status === 201) (stats[cls][name] ||= []).push(r.ms); };
let placed = 0; const end = performance.now() + SECONDS * 1000;
let minFree = Infinity; const guard = setInterval(() => { minFree = Math.min(minFree, os.freemem() / 1048576); }, 500);
const cpu = () => { try { return Number(execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${PID}).CPU`]).toString().trim().replace(',', '.')); } catch { return null; } };
const c0 = PID ? cpu() : null; const t0 = performance.now();
const visitor = async () => { while (performance.now() < end) {
  const r = Math.random();
  const [n, p] = r < .1 ? ['store', 'store'] : r < .2 ? ['categories', 'categories'] : r < .55 ? ['list', `products?pageSize=24&page=${1 + Math.floor(Math.random() * 20)}`] : r < .7 ? ['search', `products?q=Product%20${1 + Math.floor(Math.random() * 500)}`] : ['detail', `products/${pick(slugs)}`];
  rec('visitor', n, await call('GET', p)); } };
const customer = async (c) => { while (performance.now() < end) {
  rec('customer', 'me', await call('GET', 'me', null, c.token));
  rec('customer', 'add to cart', await call('POST', 'cart/items', { variantId: VARIANT, quantity: 1 }, c.token));
  rec('customer', 'cart', await call('GET', 'cart', null, c.token));
  const q = await call('POST', 'checkout/quote', {}, c.token); rec('customer', 'quote', q);
  if (q.status === 200 && Math.random() < 0.25) {
    const o = await call('POST', 'orders', { addressId: c.addressId, paymentMethod: 'CashOnDelivery', expectedTotal: q.json.total }, c.token, { 'Idempotency-Key': crypto.randomUUID() });
    rec('customer', 'place order', o); if (o.status === 201) placed++;
  }
  rec('customer', 'my orders', await call('GET', 'orders', null, c.token)); } };
const admin = async () => { while (performance.now() < end) {
  rec('admin', 'dashboard', await call('GET', 'admin/dashboard', null, adminToken));
  rec('admin', 'product list', await call('GET', 'admin/products?pageSize=20', null, adminToken));
  rec('admin', 'orders list', await call('GET', 'admin/orders?pageSize=20', null, adminToken)); } };
await Promise.all([...Array.from({ length: nV }, visitor), ...customers.map(customer), ...Array.from({ length: nA }, admin)]);
clearInterval(guard);
const wall = (performance.now() - t0) / 1000; const c1 = PID ? cpu() : null;
const pc = (a, p) => { a.sort((x, y) => x - y); return Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))] * 10) / 10; };
const out = { at: new Date().toISOString(), vus: VUS, seconds: Math.round(wall), customersReady: customers.length, ordersPlaced: placed, minFreeMb: Math.round(minFree),
  apiCpuPct: c0 != null && c1 != null ? Math.round((c1 - c0) / wall / os.cpus().length * 1000) / 10 : null, classes: {} };
let total = 0;
for (const cls of Object.keys(st)) {
  const n = Object.values(st[cls]).reduce((s, v) => s + v, 0); total += n;
  out.classes[cls] = { requests: n, status: st[cls], endpoints: Object.fromEntries(Object.entries(stats[cls]).map(([k, v]) => [k, { n: v.length, p50: pc(v, .5), p95: pc(v, .95), p99: pc(v, .99) }])) };
}
out.rps = Math.round(total / wall);
console.log(JSON.stringify(out, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
