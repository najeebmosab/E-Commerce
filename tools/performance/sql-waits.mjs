// Samples SQL Server once a second while a load run is going: requests that wait, memory grants, blockers.
// node sql-waits.mjs --db ECommerce_Test_PerfAudit --seconds 120 --out waits.json   (throwaway databases only)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DB = arg('db', process.env.PERF_DB); const SECONDS = Number(arg('seconds', 60)); const OUT = arg('out', 'waits.json');
if (!/^ECommerce_Test_[A-Za-z0-9_]+$/.test(DB ?? '')) { console.error('refusing: not an ECommerce_Test_* database'); process.exit(2); }
const Q = `SET NOCOUNT ON;
SELECT 'W|'+ISNULL(r.wait_type,'-')+'|'+CAST(r.wait_time AS varchar(12))+'|'+CAST(r.blocking_session_id AS varchar(6))+'|'+CAST(ISNULL(g.requested_memory_kb,0)/1024 AS varchar(12))+'|'+CAST(ISNULL(g.granted_memory_kb,-1)/1024 AS varchar(12))+'|'+REPLACE(REPLACE(LEFT(ISNULL(t.text,''),90),CHAR(10),' '),CHAR(13),' ')
FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t LEFT JOIN sys.dm_exec_query_memory_grants g ON g.session_id=r.session_id
WHERE r.database_id=DB_ID('${DB}') AND r.session_id<>@@SPID AND (r.wait_time>=300 OR g.granted_memory_kb IS NULL AND g.session_id IS NOT NULL);
SELECT 'M|'+CAST(COUNT(*) AS varchar(8))+'|'+CAST(ISNULL(SUM(requested_memory_kb),0)/1024 AS varchar(10)) FROM sys.dm_exec_query_memory_grants WHERE granted_memory_kb IS NULL;`;
const out = []; const t0 = Date.now();
while ((Date.now() - t0) / 1000 < SECONDS) {
  const s = Date.now();
  try {
    const lines = execFileSync('sqlcmd', ['-S', '.', '-E', '-C', '-I', '-d', DB, '-h', '-1', '-W', '-Q', Q], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
    const waiting = lines.filter((l) => l.startsWith('W|')).map((l) => { const p = l.split('|'); return { wait: p[1], ms: +p[2], blocker: +p[3], reqMb: +p[4], grantMb: +p[5], sql: p[6] }; });
    const m = (lines.find((l) => l.startsWith('M|')) ?? 'M|0|0').split('|');
    if (waiting.length || +m[1]) out.push({ t: Math.round((s - t0) / 1000), pendingGrants: +m[1], pendingMb: +m[2], waiting });
  } catch (e) { out.push({ t: Math.round((s - t0) / 1000), error: String(e.message).slice(0, 80) }); }
  const d = 1000 - (Date.now() - s); if (d > 0) await new Promise((r) => setTimeout(r, d));
}
const byWait = {};
for (const o of out) for (const w of o.waiting ?? []) byWait[w.wait] = (byWait[w.wait] ?? 0) + 1;
fs.writeFileSync(OUT, JSON.stringify({ db: DB, seconds: SECONDS, samplesWithWaits: out.length, byWait, samples: out }, null, 1));
console.log('samples with waits:', out.length, JSON.stringify(byWait));
