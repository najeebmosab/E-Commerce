// Sign-in: 20 warm-up requests, then 200, one at a time and ten at a time; p50 and p95 against 800 ms (PF-001).
// API_URL (default https://localhost:7080/api/v1), ADMIN_EMAIL and ADMIN_PASSWORD come from the environment.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // The local development certificate.
const API = process.env.API_URL ?? 'https://localhost:7080/api/v1';
// Safety (Round 6 review): these tools sign in and load the API they point at. They never run against a target the caller did not name:
// set PERF_CONFIRM_TARGET to exactly the API address, and only for a throwaway test API, never ECommerce_Dev.
if (process.env.PERF_CONFIRM_TARGET !== API || !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(API)) { console.error('refusing: set PERF_CONFIRM_TARGET to ' + API + ' (local throwaway API only)'); process.exit(2); }
const body = JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
const call = async () => {
  const start = performance.now();
  const reply = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' }, body });
  await reply.arrayBuffer();
  if (!reply.ok) throw new Error(`sign-in: ${reply.status}`);
  return performance.now() - start;
};
for (let i = 0; i < 20; i++) await call();
console.log('| Load | p50 ms | p95 ms | max ms |\n|---|---|---|---|');
for (const concurrency of [1, 10]) {
  const times = [];
  let left = 200;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (left-- > 0) times.push(await call());
  }));
  times.sort((a, b) => a - b);
  console.log(`| ${concurrency} at a time | ${Math.round(times[99])} | ${Math.round(times[189])} | ${Math.round(times[199])} |`);
}
