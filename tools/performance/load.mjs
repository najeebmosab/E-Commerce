// Protocol-level closed-loop load generator (no browsers). Stepped virtual-user counts, one scenario mix.
// Usage: node load.mjs --base http://localhost:5090 --pid <apiPid> --mix read --steps 10,25,50 --seconds 20 --out file.json
// Guards: aborts when free RAM < MIN_FREE_MB, or error rate > 50 % in a step. Generator saturation is reported
// (event-loop delay p99 and generator CPU) so that a limit of this tool is not read as a limit of the application.
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090'));
requireLocalTarget(BASE.href);
await verifyTestDatabase(BASE.href, arg('db', process.env.PERF_DB));
const PID = Number(arg('pid', 0));
const STEPS = arg('steps', '10,25,50').split(',').map(Number);
const SECONDS = Number(arg('seconds', 20));
const MIX = arg('mix', 'read');
const OUT = arg('out', '');
const MIN_FREE_MB = Number(arg('minfree', 250));
const TIMEOUT_MS = 10000;
// --sources N: N distinct loopback source addresses (127.0.0.2 ...), each its own rate-limit partition.
const SOURCES = Number(arg('sources', 1));
const agents = Array.from({ length: SOURCES }, (_, i) =>
  new http.Agent({ keepAlive: true, maxSockets: 2000, ...(SOURCES > 1 ? { localAddress: '127.0.0.' + (2 + i) } : {}) }));

function call(path, src = 0, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const start = performance.now();
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({ agent: agents[src % agents.length], host: BASE.hostname, port: BASE.port, path, method,
      headers: { ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...headers }, timeout: TIMEOUT_MS }, (res) => {
      let n = 0; res.on('data', (c) => { n += c.length; });
      res.on('end', () => resolve({ status: res.statusCode, ms: performance.now() - start, bytes: n }));
    });
    req.on('timeout', () => { req.destroy(); resolve({ status: 'timeout', ms: performance.now() - start }); });
    req.on('error', () => resolve({ status: 'error', ms: performance.now() - start }));
    if (data) req.write(data);
    req.end();
  });
}
const json = (path) => new Promise((res, rej) => http.get({ host: BASE.hostname, port: BASE.port, path }, (r) => { let s = ''; r.on('data', (c) => s += c); r.on('end', () => res(JSON.parse(s))); }).on('error', rej));

// Scenario mix (weights). Visitors browse: store, categories, lists, filters, search, product pages.
const first = await json('/api/v1/products?pageSize=24');
const slugs = first.items.map((i) => i.slug);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SCEN = {
  read: [
    [10, 'store', () => '/api/v1/store'],
    [10, 'categories', () => '/api/v1/categories'],
    [5, 'brands', () => '/api/v1/brands'],
    [30, 'product list', () => `/api/v1/products?pageSize=24&page=${1 + Math.floor(Math.random() * 20)}`],
    [15, 'product list filtered', () => '/api/v1/products?category=main-2&minPrice=50&maxPrice=300&inStock=true&sort=price_asc'],
    [10, 'search', () => `/api/v1/products?q=Product%20${1 + Math.floor(Math.random() * 500)}`],
    [20, 'product detail', () => `/api/v1/products/${pick(slugs)}`],
  ],
  // Worst case for a cache: almost every request has a key never seen before (random price ranges, search text, page sizes).
  diverse: [
    [20, 'store', () => '/api/v1/store'],
    [40, 'product list (unique key)', () => `/api/v1/products?pageSize=${12 + Math.floor(Math.random() * 60)}&page=${1 + Math.floor(Math.random() * 8)}&minPrice=${Math.floor(Math.random() * 100)}&maxPrice=${150 + Math.floor(Math.random() * 400)}`],
    [20, 'search (unique key)', () => `/api/v1/products?q=Product%20${Math.floor(Math.random() * 500)}&pageSize=${12 + Math.floor(Math.random() * 60)}`],
    [20, 'product detail', () => `/api/v1/products/${pick(slugs)}`],
  ],
};
const table = SCEN[MIX]; const total = table.reduce((s, r) => s + r[0], 0);
const chooseScenario = () => { let r = Math.random() * total; for (const s of table) { if ((r -= s[0]) < 0) return s; } return table[0]; };

const ps = (cmd) => { try { return Number(execFileSync('powershell', ['-NoProfile', '-Command', cmd]).toString().trim().replace(',', '.')); } catch { return null; } };
const cpuSeconds = () => PID ? ps(`(Get-Process -Id ${PID}).CPU`) : null;
const rssMb = () => PID ? ps(`[math]::Round((Get-Process -Id ${PID}).WorkingSet64/1MB)`) : null;
const pct = (a, p) => a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))] * 10) / 10 : null;
const cores = os.cpus().length;

const results = [];
for (const vus of STEPS) {
  if (os.freemem() / 1048576 < MIN_FREE_MB) { console.log(`ABORT guard: free RAM ${Math.round(os.freemem() / 1048576)} MB < ${MIN_FREE_MB}`); results.push({ vus, aborted: 'low-memory' }); break; }
  const lag = monitorEventLoopDelay({ resolution: 10 }); lag.enable();
  const gen0 = process.cpuUsage(); const cpu0 = cpuSeconds(); let minFree = Infinity;
  const times = []; const status = {}; const perScen = {}; let bytes = 0;
  const t0 = performance.now(); const end = t0 + SECONDS * 1000;
  const guard = setInterval(() => { minFree = Math.min(minFree, os.freemem() / 1048576); }, 500);
  await Promise.all(Array.from({ length: vus }, async (_, vu) => {
    while (performance.now() < end) {
      const [, name, mk] = chooseScenario();
      const r = await call(mk(), vu);
      status[r.status] = (status[r.status] || 0) + 1;
      if (r.status === 200) { times.push(r.ms); bytes += r.bytes; (perScen[name] ||= []).push(r.ms); }
    }
  }));
  clearInterval(guard); lag.disable();
  const wall = (performance.now() - t0) / 1000; const cpu1 = cpuSeconds(); const gen1 = process.cpuUsage(gen0);
  times.sort((a, b) => a - b);
  const n = Object.values(status).reduce((s, v) => s + v, 0); const ok = status[200] || 0;
  const row = { vus, seconds: Math.round(wall), requests: n, ok, rps: Math.round(n / wall), okRps: Math.round(ok / wall),
    errorRate: Math.round((1 - ok / n) * 10000) / 100, status,
    p50: pct(times, .5), p95: pct(times, .95), p99: pct(times, .99), max: pct(times, 1),
    apiCpuPct: cpu0 != null && cpu1 != null ? Math.round((cpu1 - cpu0) / wall / cores * 1000) / 10 : null, apiRssMb: rssMb(),
    genCpuPct: Math.round((gen1.user + gen1.system) / 1e6 / wall / cores * 1000) / 10, genLagP99ms: Math.round(lag.percentile(99) / 1e6 * 10) / 10,
    minFreeMb: Math.round(minFree), mbps: Math.round(bytes / wall / 1048576 * 10) / 10,
    scenarios: Object.fromEntries(Object.entries(perScen).map(([k, v]) => [k, { n: v.length, p50: pct(v.sort((a, b) => a - b), .5), p95: pct(v, .95) }])) };
  results.push(row);
  console.log(JSON.stringify({ ...row, scenarios: undefined }));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), base: BASE.href, mix: MIX, cores, results }, null, 1));
  if (row.errorRate > 50) { console.log('ABORT guard: error rate > 50 %'); break; }
  await new Promise((r) => setTimeout(r, 3000)); // cool-down between steps
}
