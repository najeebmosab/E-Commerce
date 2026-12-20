// Authentication under load. Refuses non-local targets. Uses synthetic customers only.
//  1. login throughput/latency (valid credentials, C concurrent workers, S seconds)
//  2. invalid-credential logins (must all be 401, no 500, no lockout surprises for other users)
//  3. refresh-rotation race: K parallel refreshes with the SAME cookie -> exactly one may succeed
//  4. reuse of the rotated (old) cookie, refresh after logout -> 401
//  5. refresh chain throughput (each worker rotates its own cookie)
//  6. access token of a signed-out session / tampered token -> 401
import { writeFileSync } from 'node:fs';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://localhost:5090/api/v1');
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(base)) { console.error('refusing non-local target'); process.exit(2); }
requireLocalTarget(base);
await verifyTestDatabase(base, arg('db', process.env.PERF_DB));
const users = +arg('users', 20), conc = +arg('conc', 8), seconds = +arg('seconds', 15), out = arg('out', '');
const pct = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
const H = { 'Content-Type': 'application/json', 'X-CSRF': '1' };
const run = Math.random().toString(36).slice(2, 8), pw = 'Pf!' + Math.random().toString(36).slice(2, 10) + 'Zz9';
const cookieOf = r => (r.headers.getSetCookie?.() ?? []).map(c => c.split(';')[0]).find(c => c.startsWith('__Secure-rt=')) ?? null;
async function post(path, body, cookie, bearer) {
  const t = performance.now();
  const r = await fetch(`${base}/${path}`, { method: 'POST', headers: { ...H, ...(cookie ? { Cookie: cookie } : {}), ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { }
  return { status: r.status, ms: performance.now() - t, json, cookie: cookieOf(r) };
}
const res = { run, users, conc, seconds, checks: {} };
const emails = [...Array(users)].map((_, i) => `auth-${run}-${i}@example.test`);
for (const e of emails) { const r = await post('auth/register', { fullName: 'Auth Load', email: e, password: pw }); if (r.status !== 201) { console.error('register', r.status); process.exit(1); } }

async function timed(label, workers, fn) {
  const lat = [], st = {}; const end = Date.now() + seconds * 1000; let n = 0;
  await Promise.all([...Array(workers)].map(async (_, w) => { while (Date.now() < end) { const r = await fn(w, n++); lat.push(r.ms); st[r.status] = (st[r.status] || 0) + 1; } }));
  res[label] = { requests: lat.length, rps: +(lat.length / seconds).toFixed(1), p50: +pct(lat, .5).toFixed(0), p95: +pct(lat, .95).toFixed(0), p99: +pct(lat, .99).toFixed(0), status: st };
  console.log(label, JSON.stringify(res[label]));
}
await timed('login_valid', conc, (w, n) => post('auth/login', { email: emails[n % users], password: pw }));
// the invalid storm hits only the first 3 accounts: the application locks an account after repeated failures (by design)
await timed('login_invalid', conc, (w, n) => post('auth/login', { email: emails[n % 3], password: pw + 'x' }));
// after the failed storm the real owner must still be able to sign in (no lockout of valid users in this run)
const locked = await post('auth/login', { email: emails[0], password: pw });
const untouched = await post('auth/login', { email: emails[10], password: pw });
res.checks.targeted_account_after_storm = locked.status; res.checks.other_account_after_storm = untouched.status;
console.log('targeted account after invalid storm', locked.status, '| untouched account', untouched.status);

// 3/4 rotation race
const race = await post('auth/login', { email: emails[5], password: pw });
const K = 12, ck = race.cookie;
const results = await Promise.all([...Array(K)].map(() => post('auth/refresh', null, ck)));
const ok = results.filter(r => r.status === 200), bad = results.filter(r => r.status !== 200);
res.checks.rotation_race = { parallel: K, success: ok.length, other: bad.map(r => r.status) };
console.log('rotation race', JSON.stringify(res.checks.rotation_race));
const reuse = await post('auth/refresh', null, ck); res.checks.reuse_of_rotated_cookie = reuse.status;
const newest = ok.find(r => r.cookie);
const afterReuse = newest ? await post('auth/refresh', null, newest.cookie) : { status: 'n/a' };
res.checks.new_cookie_after_reuse_detected = afterReuse.status;
console.log('reuse old', reuse.status, '| newest cookie after reuse', afterReuse.status);

// logout then refresh / old access token
const s = await post('auth/login', { email: emails[6], password: pw });
const me = await fetch(`${base}/me/addresses`, { headers: { Authorization: `Bearer ${s.json.accessToken}` } });
await post('auth/logout', null, s.cookie);
const afterLogoutRefresh = await post('auth/refresh', null, s.cookie);
const me2 = await fetch(`${base}/me/addresses`, { headers: { Authorization: `Bearer ${s.json.accessToken}` } });
const tampered = await fetch(`${base}/me/addresses`, { headers: { Authorization: `Bearer ${s.json.accessToken.slice(0, -3)}abc` } });
res.checks.logout = { me_before: me.status, refresh_after_logout: afterLogoutRefresh.status, access_token_after_logout: me2.status, tampered_token: tampered.status };
console.log('logout', JSON.stringify(res.checks.logout));

// 5 refresh chains
const jars = []; for (let i = 0; i < conc; i++) jars.push((await post('auth/login', { email: emails[11 + i % (users - 11)], password: pw })).cookie);
await timed('refresh_chain', conc, async (w) => { const r = await post('auth/refresh', null, jars[w]); if (r.cookie) jars[w] = r.cookie; return r; });
if (out) writeFileSync(out, JSON.stringify(res, null, 1));
