// Dashboard benchmark: A administrators call GET admin/dashboard in a closed loop while V visitors read the catalog
// (unique query strings, so the public cache never helps them). Reports both classes separately so the interference of
// the dashboard with unrelated requests is visible. Needs PERF_ADMIN_EMAIL / PERF_ADMIN_PASSWORD in the environment.
// Refuses any target that is not localhost.
import { writeFileSync } from 'node:fs';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://localhost:5090/api/v1');
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(base)) { console.error('refusing non-local target'); process.exit(2); }
requireLocalTarget(base);
await verifyTestDatabase(base, arg('db', process.env.PERF_DB));
const admins = +arg('admins', 4), visitors = +arg('visitors', 0), seconds = +arg('seconds', 30), out = arg('out', '');
const pct = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;

async function login() {
  const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' },
    body: JSON.stringify({ email: process.env.PERF_ADMIN_EMAIL, password: process.env.PERF_ADMIN_PASSWORD }) });
  if (!r.ok) throw new Error('login ' + r.status);
  return (await r.json()).accessToken;
}
const token = await login();
const stats = { dashboard: { lat: [], status: {} }, catalog: { lat: [], status: {} } };
const end = Date.now() + seconds * 1000;
let n = 0;
async function worker(kind) {
  while (Date.now() < end) {
    const url = kind === 'dashboard' ? `${base}/admin/dashboard` : `${base}/products?pageSize=24&page=${1 + (n++ % 20)}&q=${n}`;
    const t = performance.now();
    let status = 0;
    try { const r = await fetch(url, { headers: kind === 'dashboard' ? { Authorization: `Bearer ${token}` } : {} }); await r.arrayBuffer(); status = r.status; }
    catch { status = -1; }
    const s = stats[kind]; s.lat.push(performance.now() - t); s.status[status] = (s.status[status] || 0) + 1;
  }
}
const jobs = [...Array(admins).fill('dashboard'), ...Array(visitors).fill('catalog')].map(worker);
await Promise.all(jobs);
const res = { admins, visitors, seconds, base };
for (const [k, s] of Object.entries(stats)) if (s.lat.length)
  res[k] = { requests: s.lat.length, rps: +(s.lat.length / seconds).toFixed(1), p50: +pct(s.lat, .5).toFixed(0), p95: +pct(s.lat, .95).toFixed(0), p99: +pct(s.lat, .99).toFixed(0), status: s.status };
console.log(JSON.stringify(res));
if (out) writeFileSync(out, JSON.stringify(res, null, 1));
