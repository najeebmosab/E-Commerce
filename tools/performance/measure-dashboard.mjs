// The two dashboard endpoints: 20 warm-up requests, then 200 with 10 at a time; p50 and p95 against 500 ms.
// CONCURRENCY (default 10) is how many requests run at once. API_URL (default https://localhost:7081/api/v1), ADMIN_EMAIL and ADMIN_PASSWORD come from the environment.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // The local development certificate.
const API = process.env.API_URL ?? 'https://localhost:7081/api/v1';
// Safety (Round 6 review): these tools sign in and load the API they point at. They never run against a target the caller did not name:
// set PERF_CONFIRM_TARGET to exactly the API address, and only for a throwaway test API, never ECommerce_Dev.
if (process.env.PERF_CONFIRM_TARGET !== API || !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(API)) { console.error('refusing: set PERF_CONFIRM_TARGET to ' + API + ' (local throwaway API only)'); process.exit(2); }
const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' },
  body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
});
const token = (await login.json()).accessToken;
const cases = [
  ['GET /admin/dashboard', 'admin/dashboard'],
  ['GET /admin/dashboard/sales?days=7', 'admin/dashboard/sales?days=7'],
  ['GET /admin/dashboard/sales?days=30', 'admin/dashboard/sales?days=30'],
  ['GET /admin/customers (first page)', 'admin/customers?pageSize=20'],
  ['GET /admin/customers (search)', 'admin/customers?q=perf-1999'],
  ['GET /admin/activity-log', 'admin/activity-log?pageSize=20'],
  ['GET /admin/settings', 'admin/settings'],
];
const rows = [];
for (const [name, path] of cases) {
  const call = async () => {
    const start = performance.now();
    const reply = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
    await reply.arrayBuffer();
    if (!reply.ok) throw new Error(`${path}: ${reply.status}`);
    return performance.now() - start;
  };
  for (let i = 0; i < 20; i++) await call();
  const times = [];
  let left = 200;
  await Promise.all(Array.from({ length: Number(process.env.CONCURRENCY ?? 10) }, async () => {
    while (left-- > 0) times.push(await call());
  }));
  times.sort((a, b) => a - b);
  rows.push([name, Math.round(times[99]), Math.round(times[189])]);
}
console.log('| Request | p50 ms | p95 ms |\n|---|---|---|');
for (const row of rows) console.log(`| ${row.join(' | ')} |`);
const summary = await (await fetch(`${API}/admin/dashboard`, { headers: { Authorization: `Bearer ${token}` } })).json();
console.log(`\nSummary figures: gross ${summary.grossRevenue}, refunded ${summary.refundedAmount}, net ${summary.netRevenue}, orders ${summary.totalOrders}, customers ${summary.totalCustomers}`);
