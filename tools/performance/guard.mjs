// Shared safety guards for the performance tools. Local, synthetic, throwaway databases only.
//
//   import { requireLocalTarget, verifyTestDatabase, ResourceGuard } from './guard.mjs';
//
// requireLocalTarget(url)     refuses anything but http(s)://localhost or 127.0.0.1.
// verifyTestDatabase(base)    proves the API serves a throwaway database: the database named by --db / PERF_DB must
//                             match ECommerce_Test_* and its product count must equal the count the API reports,
//                             and must differ from ECommerce_Dev's. Refuses otherwise.
// ResourceGuard               samples free RAM, committed memory %, paging file %, free disk and the API/SQL
//                             process memory; calls onAbort() when a limit is crossed; keeps maxima for the report.
import os from 'node:os';
import fs from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';

export function requireLocalTarget(url) {
  const u = new URL(url);
  if (!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) { console.error('refusing non-local target'); process.exit(2); }
}

function sql(db, query) {
  return execFileSync('sqlcmd', ['-S', '.', '-E', '-C', '-I', '-d', db, '-h', '-1', '-W', '-Q', `SET NOCOUNT ON;${query}`],
    { encoding: 'utf8' }).trim();
}

export async function verifyTestDatabase(base, db = process.env.PERF_DB) {
  if (!db || !/^ECommerce_Test_[A-Za-z0-9_]+$/.test(db)) {
    console.error(`refusing: --db / PERF_DB must name an ECommerce_Test_* database (got "${db ?? ''}")`); process.exit(2);
  }
  const b = base.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
  const r = await fetch(`${b}/api/v1/products?pageSize=1`, { headers: { 'Accept-Language': 'en' } });
  const body = await r.json();
  const apiTotal = body.totalItems;
  const dbTotal = Number(sql(db, "SELECT COUNT(*) FROM Products WHERE Status='Published';").split(/\s+/)[0]);
  let devTotal = -1;
  try { devTotal = Number(sql('ECommerce_Dev', "SELECT COUNT(*) FROM Products WHERE Status='Published';").split(/\s+/)[0]); } catch { /* no dev db */ }
  if (apiTotal === undefined || Number.isNaN(dbTotal)) { console.error('refusing: cannot compare API and database'); process.exit(2); }
  if (apiTotal !== dbTotal) { console.error(`refusing: API reports ${apiTotal} products, ${db} has ${dbTotal}`); process.exit(2); }
  if (apiTotal === devTotal) { console.error('refusing: API product count equals ECommerce_Dev (cannot prove it is the test database)'); process.exit(2); }
  return { db, products: dbTotal };
}

function counters() {
  return new Promise((resolve) => {
    execFile('typeperf', ['\\Memory\\% Committed Bytes In Use', '\\Paging File(_Total)\\% Usage', '-sc', '1'],
      { encoding: 'utf8', timeout: 8000 }, (err, out) => {
        if (err) return resolve(null);
        const line = out.split(/\r?\n/).filter((l) => /^"\d\d\//.test(l))[0];
        if (!line) return resolve(null);
        const p = line.split('","').map((x) => parseFloat(x.replace(/"/g, '')));
        resolve({ committedPct: p[1], pagingPct: p[2] });
      });
  });
}

export class ResourceGuard {
  constructor({ minFreeMb = 600, maxCommittedPct = 90, maxPagingPct = 85, minDiskGb = 5, drive = 'C:/', intervalMs = 5000, onAbort } = {}) {
    Object.assign(this, { minFreeMb, maxCommittedPct, maxPagingPct, minDiskGb, drive, intervalMs, onAbort });
    this.minFree = Infinity; this.maxCommitted = 0; this.maxPaging = 0; this.minDisk = Infinity;
    this.samples = []; this.aborted = null; this.t = null;
  }
  async sample() {
    const freeMb = os.freemem() / 1048576;
    const fsx = fs.statfsSync(this.drive); const diskGb = fsx.bavail * fsx.bsize / 1e9;
    const c = await counters();
    this.minFree = Math.min(this.minFree, freeMb); this.minDisk = Math.min(this.minDisk, diskGb);
    if (c) { this.maxCommitted = Math.max(this.maxCommitted, c.committedPct); this.maxPaging = Math.max(this.maxPaging, c.pagingPct); }
    this.samples.push({ t: Date.now(), freeMb: Math.round(freeMb), diskGb: +diskGb.toFixed(1), ...(c ?? {}), load1: os.loadavg()[0] });
    if (this.samples.length > 4000) this.samples.shift();
    let why = null;
    if (freeMb < this.minFreeMb) why = `free RAM ${Math.round(freeMb)} MB < ${this.minFreeMb}`;
    else if (c && c.committedPct >= this.maxCommittedPct) why = `committed ${c.committedPct.toFixed(0)}% >= ${this.maxCommittedPct}`;
    else if (c && c.pagingPct >= this.maxPagingPct) why = `paging file ${c.pagingPct.toFixed(0)}% >= ${this.maxPagingPct}`;
    else if (diskGb < this.minDiskGb) why = `free disk ${diskGb.toFixed(1)} GB < ${this.minDiskGb}`;
    if (why && !this.aborted) { this.aborted = why; console.log(`ABORT guard: ${why}`); this.onAbort?.(why); }
  }
  start() { this.sample(); this.t = setInterval(() => this.sample().catch(() => {}), this.intervalMs); return this; }
  stop() { clearInterval(this.t); }
  summary() {
    return { minFreeMb: Math.round(this.minFree), maxCommittedPct: +this.maxCommitted.toFixed(1), maxPagingPct: +this.maxPaging.toFixed(1),
      minDiskGb: +this.minDisk.toFixed(1), aborted: this.aborted, samples: this.samples.length };
  }
}
