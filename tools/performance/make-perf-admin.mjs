// Gives a throwaway, marked performance database an administrator whose password is known to the run.
// The application refuses to seed a second administrator, and the password of the first one is not kept anywhere.
// Registers a normal account through the API, then replaces its Customer role with the Admin role to that user in the database.
// Guards: the target API must serve a database that verifyTestDatabase accepts (ECommerce_Test_*, PerfTestDatabase=1).
// node make-perf-admin.mjs --db ECommerce_Test_PerfAudit --email perf-admin-r6@example.test --out admin.env   (prints nothing secret)
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { requireLocalTarget, verifyTestDatabase } from './guard.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = new URL(arg('base', 'http://localhost:5090')); const DB = arg('db', process.env.PERF_DB);
const EMAIL = arg('email', 'perf-admin-r6@example.test'); const OUT = arg('out');
requireLocalTarget(BASE.href);
await verifyTestDatabase(BASE.href, DB);
const password = 'Pa1!' + crypto.randomBytes(18).toString('base64url');
const post = (path, body) => new Promise((resolve) => {
  const data = JSON.stringify(body);
  const req = http.request({ host: BASE.hostname, port: BASE.port, path: '/api/v1/' + path, method: 'POST', headers: { 'X-CSRF': '1', 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } },
    (res) => { let s = ''; res.on('data', (c) => s += c); res.on('end', () => resolve({ status: res.statusCode, body: s })); });
  req.write(data); req.end();
});
const reg = await post('auth/register', { fullName: 'Perf Admin R6', email: EMAIL, password });
if (reg.status >= 300) { console.error('register failed', reg.status, reg.body.slice(0, 200)); process.exit(1); }
const q = `SET NOCOUNT ON; UPDATE ur SET RoleId = r.Id FROM AspNetUserRoles ur JOIN AspNetUsers u ON u.Id = ur.UserId CROSS JOIN AspNetRoles r WHERE u.Email = N'${EMAIL}' AND r.Name = N'Admin'; SELECT @@ROWCOUNT;`; // one role per user: the account becomes an administrator
console.log('role rows added:', execFileSync('sqlcmd', ['-S', '.', '-E', '-C', '-I', '-d', DB, '-h', '-1', '-W', '-Q', q], { encoding: 'utf8' }).trim());
if (OUT) fs.writeFileSync(OUT, `export PERF_ADMIN_EMAIL=${EMAIL}\nexport PERF_ADMIN_PASSWORD='${password}'\n`);
console.log('admin ready:', EMAIL);
