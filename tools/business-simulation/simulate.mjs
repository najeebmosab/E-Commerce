// Tessel business simulation: one year of SYNTHETIC commercial activity, driven through the application's own HTTP API.
//
//   node simulate.mjs --base http://localhost:7081 --db ECommerce_Test_SimCheck [--orders 500 --customers 100 --seed 20261221] [--plan-only]
//
// Every customer, order, payment, status change, cancellation, refund, coupon and stock adjustment is a real API call, so
// all business rules, stock movements, invoices, histories and audit rows are produced by the application itself.
// The only thing the API cannot do is run in the past. Events are therefore executed in chronological order of their
// TARGET time, each one's real start/end is logged, and a final narrowly scoped, development-only step (shift-time.sql,
// generated here) moves the timestamp columns of the rows created by the run onto the target timeline. Nothing else is
// changed: no constraint is disabled, no key, status, quantity or amount is touched.
//
// Safety: local targets only; database must be ECommerce_Dev or ECommerce_Test_*; the API on --base must be connected to
// exactly that database; a database that already carries the TesselBusinessSimulation marker is refused, so a re-run can
// never add a second batch. Administrator access comes from an already signed-in browser (CDP), never from a password.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes('--' + k);
const BASE = new URL(arg('base', 'http://localhost:7081'));
const DB = arg('db');
const N_ORDERS = Number(arg('orders', 500));
const N_CUSTOMERS = Number(arg('customers', 100));
const SEED = Number(arg('seed', 20261221));
const CDP = arg('cdp', 'http://localhost:9333');
const OUT = arg('out', path.join(path.dirname(fileURLToPath(import.meta.url)), '.local'));
const PLAN_ONLY = flag('plan-only');
fs.mkdirSync(OUT, { recursive: true });

// ---------- safety ----------
if (!/^(localhost|127\.0\.0\.1)$/.test(BASE.hostname)) { console.error('refusing non-local API'); process.exit(2); }
if (!DB || !/^(ECommerce_Dev|ECommerce_Test_[A-Za-z0-9_]+)$/.test(DB)) { console.error('refusing database name', DB); process.exit(2); }
const sql = (q, db = DB) => execFileSync('sqlcmd', ['-S', 'localhost', '-E', '-C', '-I', '-d', db, '-h', '-1', '-W', '-s', '|', '-Q', `SET NOCOUNT ON;${q}`],
  { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const sqlRows = (q) => sql(q).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split('|'));

function listeningPids(port) {
  const out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
  const pids = new Set();
  for (const l of out.split(/\r?\n/)) { const m = l.trim().split(/\s+/); if (m[3] === 'LISTENING' && m[1]?.endsWith(':' + BASE.port)) pids.add(Number(m[4])); }
  return [...pids];
}
function verifyIdentity() {
  const pids = listeningPids();
  if (pids.length !== 1) { console.error('expected exactly one process on port', BASE.port, pids); process.exit(2); }
  const dbs = sql(`SELECT DISTINCT DB_NAME(database_id) FROM sys.dm_exec_sessions WHERE host_process_id=${pids[0]} AND is_user_process=1`, 'master').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (dbs.length !== 1 || dbs[0] !== DB) { console.error('API is connected to', dbs, 'not', DB); process.exit(2); }
  const marker = sql(`SELECT COUNT(*) FROM sys.extended_properties WHERE class=0 AND name='TesselBusinessSimulation'`);
  if (marker !== '0') { console.error('this database already carries the TesselBusinessSimulation marker; refusing a second batch'); process.exit(2); }
  const server = sql('SELECT @@SERVERNAME + \'|\' + CAST(SERVERPROPERTY(\'Edition\') AS NVARCHAR(100))');
  console.log('target verified:', DB, 'on', server, '| API pid', pids[0]);
}

// ---------- deterministic randomness ----------
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
const between = (a, b) => a + rnd() * (b - a);
const int = (a, b) => Math.floor(between(a, b + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const weighted = (items, w) => { const total = w.reduce((s, x) => s + x, 0); let r = rnd() * total; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
const MIN = 60e3, HOUR = 36e5, DAY = 864e5;

const NOW = Date.now();
const START = NOW - 364 * DAY;
const CUTOFF = NOW - 15 * MIN; // nothing is planned in the future

// ---------- fictional people ----------
const NAMES = {
  en: { first: [['Daniel', 'daniel'], ['Maya', 'maya'], ['Oliver', 'oliver'], ['Emma', 'emma'], ['Noah', 'noah'], ['Sophie', 'sophie'], ['Liam', 'liam'], ['Chloe', 'chloe'], ['Ethan', 'ethan'], ['Grace', 'grace'], ['Lucas', 'lucas'], ['Hannah', 'hannah'], ['Adam', 'adam'], ['Ruby', 'ruby'], ['Jonas', 'jonas']],
    last: [['Whitfield', 'whitfield'], ['Harper', 'harper'], ['Bennett', 'bennett'], ['Callahan', 'callahan'], ['Prescott', 'prescott'], ['Lindqvist', 'lindqvist'], ['Okafor', 'okafor'], ['Marlowe', 'marlowe'], ['Fairbanks', 'fairbanks'], ['Ashdown', 'ashdown']] },
  ar: { first: [['ليلى', 'layla'], ['كريم', 'karim'], ['سلمى', 'salma'], ['يوسف', 'yousef'], ['نور', 'nour'], ['هالة', 'hala'], ['طارق', 'tareq'], ['ريما', 'rima'], ['زياد', 'ziad'], ['دانة', 'dana']],
    last: [['حداد', 'haddad'], ['الخطيب', 'khatib'], ['منصور', 'mansour'], ['سليمان', 'sulaiman'], ['العلي', 'alali'], ['نصار', 'nassar'], ['شاهين', 'shaheen']] },
  he: { first: [['נועה', 'noa'], ['איתן', 'eitan'], ['מיה', 'mia'], ['עמית', 'amit'], ['שירה', 'shira'], ['רועי', 'roei'], ['תמר', 'tamar'], ['אורי', 'uri'], ['יעל', 'yael'], ['גיל', 'gil']],
    last: [['כהן', 'cohen'], ['לוי', 'levi'], ['מזרחי', 'mizrahi'], ['פרידמן', 'friedman'], ['אברהם', 'avraham'], ['דהן', 'dahan'], ['שפירא', 'shapira']] },
};
const CITIES = [['Haifa', 'HaNamal', '3100001'], ['Nazareth', 'Paulus VI', '1610001'], ['Tel Aviv', 'Rothschild', '6688101'], ['Jerusalem', 'Jaffa Road', '9414201'], ['Beer Sheva', 'Rager Blvd', '8458001'], ['Acre', 'Weizmann', '2412001'], ['Netanya', 'Herzl', '4210001'], ['Eilat', 'HaTmarim', '8800001']];

// ---------- calendar ----------
const MONTH_W = [0.7, 0.7, 0.85, 0.9, 0.9, 0.85, 0.8, 0.9, 1.0, 1.05, 1.5, 1.3];
function dayWeight(ts) {
  const d = new Date(ts); const age = (ts - START) / (NOW - START);
  let w = MONTH_W[d.getUTCMonth()] * (0.65 + 0.7 * age);
  w *= d.getUTCDay() === 5 ? 0.8 : d.getUTCDay() === 6 ? 0.7 : 1; // Friday and Saturday are quieter
  const blackFriday = NOW - 26 * DAY, blackEnd = NOW - 21 * DAY;
  if (ts >= blackFriday && ts <= blackEnd) w *= 3;
  return w;
}
const HOUR_W = [.2, .1, .05, .05, .05, .1, .3, .6, .9, 1, 1, 1.1, 1.3, 1.2, 1, 1, 1.1, 1.3, 1.6, 1.8, 1.8, 1.4, .8, .4];
function sampleTime() {
  const days = Math.ceil((CUTOFF - START) / DAY);
  const ws = Array.from({ length: days }, (_, i) => dayWeight(START + i * DAY));
  const day = weighted([...ws.keys()], ws);
  const hour = weighted([...HOUR_W.keys()], HOUR_W); // local hour; the stored value is UTC (local - 2h)
  return Math.min(CUTOFF, START + day * DAY + ((hour - 2 + 24) % 24) * HOUR + int(0, 59) * MIN + int(0, 59) * 1000);
}

// ---------- catalogue ----------
function loadCatalogue() {
  const rows = sqlRows(`SELECT v.Id, v.ProductId, v.Price, i.Quantity FROM ProductVariants v
    JOIN Products p ON p.Id=v.ProductId JOIN InventoryItems i ON i.VariantId=v.Id WHERE p.Status='Published' AND v.IsActive=1 ORDER BY v.Id`)
    .map(([id, productId, price, stock]) => ({ id: Number(id), productId: Number(productId), price: Number(price), stock: Number(stock) }));
  const products = [...new Set(rows.map((r) => r.productId))];
  // popularity: a fixed random permutation with a Zipf-like weight
  const order = products.map((p) => [p, rnd()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const rank = new Map(order.map((p, i) => [p, i + 1]));
  for (const r of rows) r.pop = 1 / Math.pow(rank.get(r.productId), 0.85);
  return rows;
}

// ---------- plan ----------
const COUPONS = [
  ['WELCOME10', 'Percent', 10, 0, null, -364, 400], ['WINTER15', 'Percent', 15, 300, null, -364, -300], ['SPRING20', 'Percent', 20, 300, null, -270, -240],
  ['SAVE50', 'Fixed', 50, 400, null, -330, 400], ['SUMMER12', 'Percent', 12, 0, null, -190, -120], ['SCHOOL80', 'Fixed', 80, 300, 60, -120, -90],
  ['AUTUMN10', 'Percent', 10, 150, null, -90, -60], ['BLACKFRIDAY25', 'Percent', 25, 300, 80, -26, -22], ['CYBER100', 'Fixed', 100, 400, null, -24, -17],
  ['VIP200', 'Fixed', 200, 1500, 15, -200, 200], ['HOLIDAY15', 'Percent', 15, 250, null, -12, 12], ['NEWYEAR30', 'Fixed', 30, 200, null, 10, 25],
  ['FLASH5', 'Percent', 5, 0, 10, -60, -55], ['LEGACY20', 'Percent', 20, 300, null, -300, 200], ['SPRINGSAVE', 'Fixed', 40, 350, 40, -250, -200],
].map(([code, type, value, min, limit, s, e]) => ({ code, type, value, min, limit, start: NOW + s * DAY, end: NOW + e * DAY, used: 0, deactivateAt: code === 'LEGACY20' ? NOW - 100 * DAY : null }));

function buildPlan() {
  const cat = loadCatalogue();
  const stock = new Map(cat.map((v) => [v.id, v.stock]));
  const byProduct = new Map(); for (const v of cat) { if (!byProduct.has(v.productId)) byProduct.set(v.productId, []); byProduct.get(v.productId).push(v); }
  const prodIds = [...byProduct.keys()]; const prodW = prodIds.map((p) => byProduct.get(p)[0].pop);

  // customers
  const customers = [];
  const langs = ['en', 'en', 'en', 'ar', 'ar', 'he', 'he'];
  const used = new Set();
  for (let i = 0; i < N_CUSTOMERS; i++) {
    const lang = langs[i % langs.length]; const set = NAMES[lang];
    let f, l, email, n = 0;
    do { f = pick(set.first); l = pick(set.last); email = `${f[1]}.${l[1]}${n ? n : ''}@example.com`; n++; } while (used.has(email));
    used.add(email);
    const city = pick(CITIES);
    customers.push({ i, lang, fullName: `${f[0]} ${l[0]}`, email, city, loyalty: between(0.3, 3), orders: 0, firstAt: null, signupAt: null });
  }
  // orders: times first, sorted
  const times = Array.from({ length: N_ORDERS }, sampleTime).sort((a, b) => a - b);
  // first-order slots: each customer's first order, front-loaded (growth of the customer base)
  const slots = new Set();
  const slotPool = times.map((_, i) => i);
  while (slots.size < Math.min(N_CUSTOMERS, N_ORDERS)) { const x = Math.floor(Math.pow(rnd(), 1.35) * N_ORDERS); slots.add(x); }
  const firstIdx = [...slots].sort((a, b) => a - b);
  firstIdx.forEach((idx, k) => { customers[k].firstAt = times[idx]; customers[k].firstIdx = idx; customers[k].signupAt = Math.max(START - 0, times[idx] - int(4, 180) * MIN); });
  customers.sort((a, b) => a.firstIdx - b.firstIdx);

  const events = [];
  const add = (t, kind, fn, meta = {}) => events.push({ t: Math.round(t), kind, fn, ...meta });

  // coupons
  for (const c of COUPONS) add(Math.max(START, Math.min(c.start, NOW) - HOUR), 'coupon.create', null, { coupon: c });
  for (const c of COUPONS) if (c.deactivateAt) add(c.deactivateAt, 'coupon.deactivate', null, { coupon: c });
  // A coupon whose window has ended is created open-ended (the application validates against the real clock) and then closed at its planned end.
  for (const c of COUPONS) if (c.end < NOW) add(c.end, 'coupon.expire', null, { coupon: c });

  const orders = [];
  let activeCustomers = [];
  const firstOrderOf = new Map(customers.map((c) => [c.firstIdx, c]));
  const restockedZero = new Set();
  // restock events for variants that are out of stock today (70 %), spread over the year
  for (const v of cat.filter((x) => x.stock === 0)) if (rnd() < 0.7) { add(between(START + 5 * DAY, NOW - 3 * DAY), 'stock.restock', null, { variantId: v.id, qty: int(20, 60), note: 'Supplier delivery received' }); restockedZero.add(v.id); }
  const slow = new Set(cat.filter((v) => v.pop < 0.04 && rnd() < 0.5).map((v) => v.id)); // slow lines are not replenished: they end low or out of stock

  const planStock = new Map(stock); // simulated running stock, to decide what is orderable and when to replenish
  for (const v of cat) if (v.stock === 0 && restockedZero.has(v.id)) planStock.set(v.id, 0);
  const restockTimes = events.filter((e) => e.kind === 'stock.restock').sort((a, b) => a.t - b.t);

  for (let k = 0; k < N_ORDERS; k++) {
    const t = times[k];
    // apply scheduled restocks that happened before this order (to the plan's running stock)
    while (restockTimes.length && restockTimes[0].t <= t) { const r = restockTimes.shift(); planStock.set(r.variantId, (planStock.get(r.variantId) ?? 0) + r.qty); }
    let cust = firstOrderOf.get(k);
    if (cust) activeCustomers.push(cust);
    else {
      // Repeat buyers: a mild preference for people who have bought before (square-root, not linear), nobody above 14 orders a year,
      // and a customer who ordered in the last 3 days is unlikely to order again at once.
      const pool = activeCustomers.filter((c) => c.orders < 14);
      cust = weighted(pool, pool.map((c) => c.loyalty * Math.sqrt(1 + c.orders) * Math.pow(Math.max(0.02, 1 - c.orders / 12), 1.5) * (t - (c.lastAt ?? 0) < 3 * DAY ? 0.15 : 1)));
    }
    const isFirst = cust.orders === 0; cust.orders++; cust.lastAt = t;
    // basket
    const nLines = weighted([1, 2, 3, 4, 5], [42, 30, 16, 8, 4]);
    const lines = [];
    for (let a = 0, guard = 0; lines.length < nLines && guard < 40; a++, guard++) {
      const p = weighted(prodIds, prodW); const v = pick(byProduct.get(p));
      const qty = weighted([1, 2, 3], [82, 14, 4]);
      if (lines.some((l) => l.variantId === v.id)) continue;
      let s = planStock.get(v.id) ?? 0;
      if (s < qty) {
        if (slow.has(v.id) || s > 0 && s < qty && slow.has(v.id)) continue;
        const add_ = int(30, 90); add(t - int(30, 600) * MIN, 'stock.restock', null, { variantId: v.id, qty: add_, note: 'Supplier delivery received' });
        planStock.set(v.id, s + add_); s += add_;
      }
      planStock.set(v.id, s - qty); lines.push({ variantId: v.id, qty, price: v.price });
    }
    if (!lines.length) { k--; continue; }
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    // coupon
    let coupon = null;
    if (rnd() < (isFirst ? 0.35 : 0.2)) {
      const ok = COUPONS.filter((c) => c.start <= t && t <= c.end && subtotal >= c.min && (c.limit == null || c.used < c.limit) && !(c.deactivateAt && t > c.deactivateAt));
      if (ok.length) { const welcome = ok.find((c) => c.code === 'WELCOME10'); coupon = isFirst && welcome && rnd() < 0.5 ? welcome : weighted(ok, ok.map((c) => 1 / (c.end - c.start))); coupon.used++; }
    }
    const method = rnd() < 0.55 ? 'Electronic' : 'CashOnDelivery';
    const o = { n: k, t, cust, lines, coupon: coupon?.code ?? null, method, steps: [] };
    // payment script (electronic)
    let at = t; let payAt = null;
    if (method === 'Electronic') {
      const r = rnd();
      o.pay = r < 0.78 ? ['success'] : r < 0.86 ? ['failure', 'success'] : r < 0.92 ? ['failure', 'ABANDON'] : r < 0.95 ? ['delayed_success'] : r < 0.97 ? ['duplicate_notification'] : ['duplicate_charge'];
      payAt = t + int(1, 6) * MIN;
    }
    const paid = o.pay && o.pay[o.pay.length - 1] !== 'ABANDON';
    // fulfilment path
    const r2 = rnd();
    let fate = r2 < 0.03 ? 'customerCancel' : r2 < 0.05 ? 'adminCancel' : r2 < 0.095 ? 'deliveryFailed' : 'delivered';
    if (o.pay && !paid) fate = 'abandoned';
    o.fate = fate;
    const base = payAt ?? t;
    const sched = [];
    if (fate === 'abandoned') sched.push([base + int(3, 20) * MIN, 'customer.cancel']);
    else if (fate === 'customerCancel') sched.push([base + int(5, 240) * MIN, 'customer.cancel']);
    else if (fate === 'adminCancel') { const a1 = base + int(3, 30) * HOUR; if (rnd() < 0.5) { sched.push([a1, 'admin.cancel']); } else { sched.push([base + int(2, 12) * HOUR, 'admin.status:Processing']); sched.push([a1 + 14 * HOUR, 'admin.cancel']); } }
    else {
      let c = base + int(4, 36) * HOUR; sched.push([c, 'admin.status:Processing']);
      c += int(10, 60) * HOUR; sched.push([c, 'admin.status:Shipped']);
      c += int(24, 120) * HOUR; sched.push([c, fate === 'delivered' ? 'admin.status:Delivered' : 'admin.status:DeliveryFailed']);
    }
    o.sched = sched;
    orders.push(o);
    add(t, 'order.place', null, { o });
    if (payAt) add(payAt, 'order.pay', null, { o });
    for (const [st, kind] of sched) add(st, kind, null, { o });
    // refunds: after a cancellation of a paid order, and for a duplicate charge
    const cancelStep = sched.find(([, kd]) => kd.endsWith('cancel'));
    if (paid && cancelStep && rnd() < 0.95) add(cancelStep[0] + int(4, 48) * HOUR, 'order.refund', null, { o });
    const failStep = sched.find(([, kd]) => kd === 'admin.status:DeliveryFailed');
    if (paid && failStep && rnd() < 0.9) add(failStep[0] + int(20, 72) * HOUR, 'order.refund', null, { o });
    if (o.pay?.[0] === 'duplicate_charge') add(payAt + int(2, 30) * HOUR, 'order.refund', null, { o });
  }
  // customers: register + first address, just before their first order
  for (const c of customers) add(c.signupAt, 'customer.register', null, { c });
  // stocktake write-offs (damaged / miscounted), a few over the year
  for (let i = 0; i < 25; i++) { const v = pick(cat); add(between(START + 10 * DAY, NOW - 5 * DAY), 'stock.writeoff', null, { variantId: v.id, qty: -int(1, 3), note: pick(['Damaged in storage', 'Stocktake correction', 'Returned by courier, not sellable']) }); }

  events.sort((a, b) => a.t - b.t || (a.kind === 'customer.register' ? -1 : 0));
  // drop anything beyond the cutoff (the order stays at the stage it had reached)
  const kept = events.filter((e) => e.t <= CUTOFF);
  return { customers, orders, events: kept, coupons: COUPONS, catalogue: cat };
}

function summarisePlan(p) {
  const by = {}; for (const o of p.orders) { const m = new Date(o.t).toISOString().slice(0, 7); by[m] = (by[m] || 0) + 1; }
  const kinds = {}; for (const e of p.events) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  const fates = {}; for (const o of p.orders) fates[o.fate] = (fates[o.fate] || 0) + 1;
  const methods = {}; for (const o of p.orders) methods[o.method] = (methods[o.method] || 0) + 1;
  const last30 = p.orders.filter((o) => o.t > NOW - 30 * DAY).length, last7 = p.orders.filter((o) => o.t > NOW - 7 * DAY).length;
  const repeat = p.customers.filter((c) => c.orders > 1).length;
  const dist = {}; for (const c of p.customers) dist[c.orders] = (dist[c.orders] || 0) + 1;
  console.log(JSON.stringify({ ordersPerMonth: by, eventKinds: kinds, fates, methods, last30, last7, customersWithRepeatOrders: repeat, maxOrdersOfOneCustomer: Math.max(...p.customers.map((c) => c.orders)), ordersPerCustomerDistribution: dist, couponRedemptionsPlanned: Object.fromEntries(p.coupons.map((c) => [c.code, c.used])) }, null, 1));
}

// ---------- HTTP ----------
async function call(method, p, body, token, headers = {}) {
  const res = await fetch(new URL('/api/v1/' + p, BASE), { method, headers: { 'X-CSRF': '1', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, json };
}
let adminTok = null, adminAt = 0, cdpBrowser = null;
async function adminToken() {
  if (adminTok && Date.now() - adminAt < 7 * MIN) return adminTok;
  if (!cdpBrowser) { const { chromium } = createRequire('C:/Dev/e-ecommerc/e2e/package.json')('@playwright/test'); cdpBrowser = await chromium.connectOverCDP(CDP); }
  const page = cdpBrowser.contexts()[0].pages().find((p) => p.url().includes('localhost:4200'));
  adminTok = await page.evaluate(async () => { const r = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include', headers: { 'X-CSRF': '1' } }); return r.ok ? (await r.json()).accessToken : null; });
  if (!adminTok) throw new Error('administrator session is not signed in');
  adminAt = Date.now(); return adminTok;
}
const admin = async (m, p, b) => call(m, p, b, await adminToken());
const custTok = new Map();
async function customerToken(c) {
  const hit = custTok.get(c.email); if (hit && Date.now() - hit.at < 8 * MIN) return hit.token;
  const r = await call('POST', 'auth/login', { email: c.email, password: PASSWORD });
  if (!r.json?.accessToken) throw new Error('login failed for a synthetic customer: ' + r.status);
  custTok.set(c.email, { token: r.json.accessToken, at: Date.now() }); return r.json.accessToken;
}
let PASSWORD = '';

// ---------- executor ----------
const failures = []; const log = [];
const state = new Map(); // order n -> { number, addressId, view }
async function waitFor(fn, ms = 6000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await new Promise((r) => setTimeout(r, 120)); } }
const ok = (r, what) => { if (r.status >= 400 || r.status === undefined) throw new Error(`${what}: ${r.status} ${r.json?.code ?? ''}`); return r; };

async function run(e) {
  switch (e.kind) {
    case 'coupon.create': {
      const c = e.coupon; const r = ok(await admin('POST', 'admin/coupons', { code: c.code, type: c.type, value: c.value, minSubtotal: c.min, usageLimit: c.limit, startsAt: new Date(c.start).toISOString(), endsAt: new Date(Math.max(c.end, NOW + 2 * DAY)).toISOString(), isActive: true }), 'coupon ' + c.code);
      c.id = r.json.id; c.rowVersion = r.json.rowVersion; break;
    }
    case 'coupon.expire': {
      const c = e.coupon; const cur = ok(await admin('GET', 'admin/coupons/' + c.id), 'coupon get');
      ok(await admin('PUT', 'admin/coupons/' + c.id, { code: c.code, type: c.type, value: c.value, minSubtotal: c.min, usageLimit: c.limit, startsAt: new Date(c.start).toISOString(), endsAt: new Date(c.end).toISOString(), isActive: true, rowVersion: cur.json.rowVersion }), 'coupon expire'); break;
    }
    case 'coupon.deactivate': {
      const c = e.coupon; const cur = ok(await admin('GET', 'admin/coupons/' + c.id), 'coupon get');
      ok(await admin('PUT', 'admin/coupons/' + c.id, { code: c.code, type: c.type, value: c.value, minSubtotal: c.min, usageLimit: c.limit, startsAt: new Date(c.start).toISOString(), endsAt: new Date(c.end).toISOString(), isActive: false, rowVersion: cur.json.rowVersion }), 'coupon deactivate'); break;
    }
    case 'customer.register': {
      const c = e.c;
      ok(await call('POST', 'auth/register', { fullName: c.fullName, email: c.email, password: PASSWORD, language: c.lang }), 'register');
      const tok = await customerToken(c);
      const [city, street, zip] = c.city;
      const a = ok(await call('POST', 'me/addresses', { label: 'Home', recipientName: c.fullName, phone: `+972 50 555 ${String(1000 + c.i).slice(-4)}`, city, street, building: String(int(1, 60)), postalCode: zip }, tok), 'address');
      c.addressId = a.json.id; break;
    }
    case 'order.place': {
      const o = e.o; const c = o.cust; if (!c.addressId) throw new Error('customer was not set up');
      const tok = await customerToken(c);
      let added = 0;
      for (const l of o.lines) { const r = await call('POST', 'cart/items', { variantId: l.variantId, quantity: l.qty }, tok); if (r.status === 200) added++; else if (r.json?.code !== 'quantity_exceeds_stock' && r.json?.code !== 'out_of_stock') throw new Error('cart: ' + r.status + ' ' + (r.json?.code ?? '')); }
      if (!added) throw new Error('nothing could be added to the cart');
      let code = o.coupon;
      let q = await call('POST', 'checkout/quote', code ? { couponCode: code } : {}, tok);
      if (q.status !== 200 && code) { o.couponRefused = q.json?.code; code = null; q = await call('POST', 'checkout/quote', {}, tok); }
      ok(q, 'quote');
      const p = ok(await call('POST', 'orders', { addressId: c.addressId, paymentMethod: o.method, couponCode: code ?? undefined, expectedTotal: q.json.total }, tok, { 'Idempotency-Key': crypto.randomUUID() }), 'place');
      state.set(o.n, { number: p.json.orderNumber, total: q.json.total, coupon: code });
      break;
    }
    case 'order.pay': {
      const o = e.o; const s = state.get(o.n); if (!s) return 'skipped'; const tok = await customerToken(o.cust);
      for (const scenario of o.pay) {
        if (scenario === 'ABANDON') break;
        const sess = ok(await call('POST', `orders/${s.number}/payment-attempts`, null, tok, { 'Idempotency-Key': crypto.randomUUID() }), 'start payment');
        ok(await call('POST', `sim-gateway/sessions/${sess.json.sessionReference}/complete`, { scenario }, tok), 'simulate');
        const want = scenario === 'failure' ? null : 'Confirmed';
        const settled = await waitFor(async () => { const v = (await call('GET', 'orders/' + s.number, null, tok)).json; return scenario === 'failure' ? (v.attempts?.some?.((a) => a.status === 'Failed') || v.paymentAttempts?.some?.((a) => a.status === 'Failed') ? v : null) : (v.status === want ? v : null); }, 8000);
        if (!settled && scenario !== 'failure') throw new Error('payment did not settle: ' + scenario);
        if (scenario === 'failure') await new Promise((r) => setTimeout(r, 400));
      }
      break;
    }
    case 'customer.cancel': { const o = e.o; const s = state.get(o.n); if (!s) return 'skipped'; ok(await call('POST', `orders/${s.number}/cancel`, null, await customerToken(o.cust)), 'customer cancel'); break; }
    case 'admin.cancel': { const o = e.o; const s = state.get(o.n); if (!s) return 'skipped'; const g = ok(await admin('GET', 'admin/orders/' + s.number), 'get');
      ok(await admin('POST', `admin/orders/${s.number}/cancel`, { reason: pick(['Customer asked to cancel by phone', 'Item could not be supplied', 'Address could not be verified']), rowVersion: g.json.rowVersion }), 'admin cancel'); break; }
    default:
      if (e.kind.startsWith('admin.status:')) {
        const o = e.o; const s = state.get(o.n); if (!s) return 'skipped'; const g = ok(await admin('GET', 'admin/orders/' + s.number), 'get');
        const target = e.kind.split(':')[1];
        if (!g.json.allowedStatuses.includes(target)) throw new Error(`status ${target} not allowed from ${g.json.order.status}`);
        ok(await admin('POST', `admin/orders/${s.number}/status`, { status: target, reason: target === 'DeliveryFailed' ? pick(['Recipient not available', 'Address not reachable']) : undefined, rowVersion: g.json.rowVersion }), 'status ' + target);
      } else if (e.kind === 'order.refund') {
        const o = e.o; const s = state.get(o.n); if (!s) return 'skipped'; const g = ok(await admin('GET', 'admin/orders/' + s.number), 'get');
        for (const a of g.json.attempts.filter((x) => x.needsRefund && !x.refunded)) ok(await admin('POST', `admin/orders/${s.number}/refunds`, { paymentAttemptId: a.id, note: 'Refund returned to the original payment method (simulated gateway)' }), 'refund');
      } else if (e.kind === 'stock.restock' || e.kind === 'stock.writeoff') {
        { const r = await admin('POST', `admin/inventory/${e.variantId}/adjustments`, { quantityChange: e.qty, note: e.note, clientRequestId: crypto.randomUUID() }); if (r.status === 409 && e.qty < 0) return 'skipped'; ok(r, 'adjust'); }
      } else throw new Error('unknown event ' + e.kind);
  }
}

// ---------- time shift ----------
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
function writeShiftSql(evLog, runStart, file) {
  const rows = evLog.map((e) => `(${e.k},'${new Date(e.rs).toISOString().replace('Z', '')}','${new Date(e.t).toISOString().replace('Z', '')}')`);
  const M = (col) => `(SELECT TOP 1 DATEADD(MILLISECOND, DATEDIFF(MILLISECOND, e.rs, ${col}), e.target) FROM #ev e WHERE e.rs <= ${col} ORDER BY e.rs DESC)`;
  const R = `'${new Date(runStart).toISOString().replace('Z', '')}'`;
  const s = `-- Generated by simulate.mjs. Development-only: moves the timestamp columns of the rows created by the simulation run onto the
-- target timeline. Every row keeps its keys, statuses, amounts and relationships; only dates move, all by the same rule.
SET NOCOUNT ON; SET XACT_ABORT ON;
DECLARE @run datetime2(3) = ${R};
CREATE TABLE #ev (k int PRIMARY KEY, rs datetime2(3) NOT NULL, target datetime2(3) NOT NULL);
${chunks(rows, 500).map((c) => `INSERT #ev VALUES ${c.join(',\n')};`).join('\n')}
CREATE TABLE #u (Id uniqueidentifier PRIMARY KEY);
INSERT #u SELECT Id FROM AspNetUsers WHERE Email LIKE '%@example.com' AND CreatedAtUtc >= @run;
CREATE TABLE #s (Id uniqueidentifier PRIMARY KEY, c0 datetime2(7), c1 datetime2(7));
INSERT #s SELECT Id, CreatedAtUtc, ${M('CreatedAtUtc')} FROM AuthSessions WHERE UserId IN (SELECT Id FROM #u);
BEGIN TRAN;
UPDATE Orders SET PaymentExpiresAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, PlacedAtUtc, PaymentExpiresAtUtc), ${M('PlacedAtUtc')}) WHERE PlacedAtUtc >= @run AND PaymentExpiresAtUtc IS NOT NULL;
UPDATE Orders SET PaidAtUtc = ${M('PaidAtUtc')} WHERE PlacedAtUtc >= @run AND PaidAtUtc IS NOT NULL;
UPDATE Orders SET StockRestoredAtUtc = ${M('StockRestoredAtUtc')} WHERE PlacedAtUtc >= @run AND StockRestoredAtUtc IS NOT NULL;
UPDATE Orders SET PlacedAtUtc = ${M('PlacedAtUtc')} WHERE PlacedAtUtc >= @run;
UPDATE OrderStatusHistory SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE PaymentAttempts SET CompletedAtUtc = ${M('CompletedAtUtc')} WHERE CreatedAtUtc >= @run AND CompletedAtUtc IS NOT NULL;
UPDATE PaymentAttempts SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE PaymentNotifications SET ReceivedAtUtc = ${M('ReceivedAtUtc')} WHERE ReceivedAtUtc >= @run;
UPDATE Invoices SET CancelledAtUtc = ${M('CancelledAtUtc')} WHERE IssuedAtUtc >= @run AND CancelledAtUtc IS NOT NULL;
UPDATE Invoices SET IssuedAtUtc = ${M('IssuedAtUtc')} WHERE IssuedAtUtc >= @run;
UPDATE Refunds SET RecordedAtUtc = ${M('RecordedAtUtc')} WHERE RecordedAtUtc >= @run;
UPDATE StockMovements SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE InventoryItems SET UpdatedAtUtc = ${M('UpdatedAtUtc')} WHERE UpdatedAtUtc >= @run;
UPDATE CouponRedemptions SET ReleasedAtUtc = ${M('ReleasedAtUtc')} WHERE RedeemedAtUtc >= @run AND ReleasedAtUtc IS NOT NULL;
UPDATE CouponRedemptions SET RedeemedAtUtc = ${M('RedeemedAtUtc')} WHERE RedeemedAtUtc >= @run;
UPDATE Coupons SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE EmailOutbox SET SentAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, CreatedAtUtc, SentAtUtc), ${M('CreatedAtUtc')}) WHERE CreatedAtUtc >= @run AND SentAtUtc IS NOT NULL;
UPDATE EmailOutbox SET NextAttemptAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, CreatedAtUtc, NextAttemptAtUtc), ${M('CreatedAtUtc')}) WHERE CreatedAtUtc >= @run AND NextAttemptAtUtc IS NOT NULL;
UPDATE EmailOutbox SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE CustomerAddresses SET UpdatedAtUtc = ${M('UpdatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE CustomerAddresses SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
UPDATE Carts SET UpdatedAtUtc = ${M('UpdatedAtUtc')} WHERE UpdatedAtUtc >= @run AND CustomerId IN (SELECT Id FROM #u);
UPDATE AuditLogEntries SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE CreatedAtUtc >= @run;
-- sessions and refresh tokens of the synthetic customers only (never the administrator's)
UPDATE t SET t.ConsumedAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, s.c0, t.ConsumedAtUtc), s.c1) FROM RefreshTokens t JOIN #s s ON s.Id = t.SessionId WHERE t.ConsumedAtUtc IS NOT NULL;
UPDATE t SET t.ExpiresAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, s.c0, t.ExpiresAtUtc), s.c1), t.IssuedAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, s.c0, t.IssuedAtUtc), s.c1) FROM RefreshTokens t JOIN #s s ON s.Id = t.SessionId;
UPDATE a SET a.AbsoluteExpiresAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, s.c0, a.AbsoluteExpiresAtUtc), s.c1), a.LastUsedAtUtc = DATEADD(SECOND, DATEDIFF(SECOND, s.c0, a.LastUsedAtUtc), s.c1), a.RevokedAtUtc = CASE WHEN a.RevokedAtUtc IS NULL THEN NULL ELSE DATEADD(SECOND, DATEDIFF(SECOND, s.c0, a.RevokedAtUtc), s.c1) END, a.CreatedAtUtc = s.c1 FROM AuthSessions a JOIN #s s ON s.Id = a.Id;
UPDATE AspNetUsers SET CreatedAtUtc = ${M('CreatedAtUtc')} WHERE Id IN (SELECT Id FROM #u);
COMMIT;
SELECT 'shift complete' AS result;
`;
  fs.writeFileSync(file, s);
}

// ---------- main ----------
(async () => {
  console.log('seed', SEED, '| now', new Date(NOW).toISOString());
  if (!PLAN_ONLY) verifyIdentity(); // a plan is read-only: it needs no running API
  if (flag('shift-only')) { const { runStart, evLog } = JSON.parse(fs.readFileSync(path.join(OUT, `event-log-${DB}.json`), 'utf8')); const file = path.join(OUT, `shift-time-${DB}.sql`); writeShiftSql(evLog, runStart, file); console.log(execFileSync('sqlcmd', ['-S', 'localhost', '-E', '-C', '-I', '-d', DB, '-b', '-i', file], { encoding: 'utf8' }).trim()); sql(`EXEC sys.sp_addextendedproperty @name=N'TesselBusinessSimulation', @value=N'v1 seed ${SEED} ${new Date().toISOString()}'`); console.log('marker set. done.'); return; }
  const plan = buildPlan();
  summarisePlan(plan);
  fs.writeFileSync(path.join(OUT, 'plan-summary.json'), JSON.stringify({ seed: SEED, orders: plan.orders.length, events: plan.events.length, customers: plan.customers.map((c) => ({ i: c.i, lang: c.lang, orders: c.orders })) }));
  if (PLAN_ONLY) return;

  PASSWORD = crypto.randomBytes(15).toString('base64url') + 'aA1!';
  fs.writeFileSync(path.join(OUT, `demo-customers-${DB}.local.json`), JSON.stringify({ note: 'LOCAL ONLY - never commit. Shared password of the synthetic demo customers.', password: PASSWORD, customers: plan.customers.map((c) => ({ email: c.email, name: c.fullName, language: c.lang })) }, null, 1));
  const runStart = Date.now() - 2000;
  const evLog = []; const counts = {}; let k = 0;
  for (const e of plan.events) {
    const rs = Date.now() - 30; let res = 'ok';
    try { res = (await run(e)) ?? 'ok'; } catch (err) { res = 'FAILED'; failures.push({ kind: e.kind, n: e.o?.n, t: new Date(e.t).toISOString(), error: String(err.message ?? err) }); if (failures.length <= 12) console.log('FAIL', JSON.stringify(failures.at(-1))); }
    evLog.push({ k: k++, rs, t: e.t });
    counts[e.kind + ':' + res] = (counts[e.kind + ':' + res] || 0) + 1;
    await new Promise((r) => setTimeout(r, 70));
    if (k % 250 === 0) console.log('  events', k, '/', plan.events.length, '| failures', failures.length);
  }
  console.log(JSON.stringify(counts, null, 1));
  console.log('failures:', failures.length); for (const f of failures.slice(0, 25)) console.log(' ', JSON.stringify(f));
  // let the e-mail outbox drain so no row is still changing when the dates move
  for (let i = 0; i < 900; i++) { const pending = sql(`SELECT COUNT(*) FROM EmailOutbox WHERE SentAtUtc IS NULL AND Status NOT IN ('Failed','Abandoned')`); if (pending === '0') break; await new Promise((r) => setTimeout(r, 1000)); }
  fs.writeFileSync(path.join(OUT, `event-log-${DB}.json`), JSON.stringify({ runStart, evLog }));
  const file = path.join(OUT, `shift-time-${DB}.sql`);
  writeShiftSql(evLog, runStart, file);
  console.log('shift script written:', file);
  if (flag('no-shift')) { console.log('--no-shift given; dates not moved'); return; }
  console.log(execFileSync('sqlcmd', ['-S', 'localhost', '-E', '-C', '-I', '-d', DB, '-b', '-i', file], { encoding: 'utf8' }).trim());
  sql(`EXEC sys.sp_addextendedproperty @name=N'TesselBusinessSimulation', @value=N'v1 seed ${SEED} ${new Date().toISOString()}'`);
  console.log('marker set. done.');
  if (cdpBrowser) await cdpBrowser.close();
})().catch((e) => { console.error('ABORTED', e); process.exit(1); });
