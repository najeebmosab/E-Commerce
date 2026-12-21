// Database-side monitor for a long soak (throwaway ECommerce_Test_* databases only). Every --every seconds it records:
// data and log file size, row counts of the growing tables, sessions and SQL connections used by the API (per database),
// the cumulative top wait types (the report takes deltas), pending memory grants and SQL Server's memory use.
// node soak-db-monitor.mjs --db ECommerce_Test_PerfAudit --seconds 7260 --every 60 --out soak-db.json
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DB = arg('db', process.env.PERF_DB); const SECONDS = Number(arg('seconds', 600)); const EVERY = Number(arg('every', 60)); const OUT = arg('out', 'soak-db.json');
if (!/^ECommerce_Test_[A-Za-z0-9_]+$/.test(DB ?? '')) { console.error('refusing: not an ECommerce_Test_* database'); process.exit(2); }
const rowsOf = (t) => `SELECT CONCAT('R|${t}|', SUM(p.rows)) FROM sys.partitions p WHERE p.object_id = OBJECT_ID('dbo.${t}') AND p.index_id IN (0,1);`;
const Q = `SET NOCOUNT ON;
SELECT CONCAT('F|', type_desc, '|', SUM(size)/128) FROM sys.database_files GROUP BY type_desc;
${['Orders', 'OrderItems', 'EmailOutbox', 'AuthSessions', 'RefreshTokens', 'AuditLogEntries', 'OrderStatusHistory'].map(rowsOf).join('\n')}
SELECT CONCAT('C|', DB_NAME(s.database_id), '|', COUNT(*), '|', SUM(CASE WHEN s.status = 'running' THEN 1 ELSE 0 END)) FROM sys.dm_exec_sessions s WHERE s.is_user_process = 1 AND (s.program_name LIKE '%SqlClient%' OR s.program_name LIKE 'EFCore%') GROUP BY s.database_id;
SELECT CONCAT('G|', COUNT(*)) FROM sys.dm_exec_query_memory_grants WHERE granted_memory_kb IS NULL;
SELECT CONCAT('M|', physical_memory_in_use_kb/1024, '|', memory_utilization_percentage) FROM sys.dm_os_process_memory;
SELECT TOP 8 CONCAT('W|', wait_type, '|', wait_time_ms, '|', waiting_tasks_count) FROM sys.dm_os_wait_stats WHERE wait_type NOT LIKE '%SLEEP%' AND wait_type NOT LIKE 'XE_%' AND wait_type NOT LIKE 'PARALLEL_REDO%' AND wait_type NOT IN ('BROKER_TASK_STOP','BROKER_TO_FLUSH','BROKER_EVENTHANDLER','LOGMGR_QUEUE','REQUEST_FOR_DEADLOCK_SEARCH','CHECKPOINT_QUEUE','DIRTY_PAGE_POLL','LAZYWRITER_SLEEP','WAITFOR','QDS_PERSIST_TASK_MAIN_LOOP_SLEEP','QDS_ASYNC_QUEUE','CLR_AUTO_EVENT','CLR_MANUAL_EVENT','FT_IFTS_SCHEDULER_IDLE_WAIT','PWAIT_ALL_COMPONENTS_INITIALIZED','PVS_PREALLOCATE','DISPATCHER_QUEUE_SEMAPHORE','SOS_WORK_DISPATCHER','HADR_FILESTREAM_IOMGR_IOCOMPLETION','PREEMPTIVE_OS_FLUSHFILEBUFFERS') ORDER BY wait_time_ms DESC;`;
const samples = []; const t0 = Date.now();
while ((Date.now() - t0) / 1000 < SECONDS) {
  const s = Date.now(); const row = { t: Math.round((s - t0) / 1000), at: new Date().toISOString(), files: {}, rows: {}, conns: {}, waits: {} };
  try {
    for (const l of execFileSync('sqlcmd', ['-S', '.', '-E', '-C', '-I', '-d', DB, '-h', '-1', '-W', '-Q', Q], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)) {
      const p = l.split('|');
      if (p[0] === 'F') row.files[p[1]] = +p[2]; else if (p[0] === 'R') row.rows[p[1]] = +p[2]; else if (p[0] === 'C') row.conns[p[1]] = { total: +p[2], running: +p[3] };
      else if (p[0] === 'G') row.pendingGrants = +p[1]; else if (p[0] === 'M') { row.sqlMemMb = +p[1]; row.sqlMemUtilPct = +p[2]; } else if (p[0] === 'W') row.waits[p[1]] = { ms: +p[2], tasks: +p[3] };
    }
  } catch (e) { row.error = String(e.message).slice(0, 100); }
  samples.push(row); fs.writeFileSync(OUT + '.partial', JSON.stringify({ db: DB, every: EVERY, samples }));
  const d = EVERY * 1000 - (Date.now() - s); if (d > 0) await new Promise((r) => setTimeout(r, d));
}
fs.writeFileSync(OUT, JSON.stringify({ db: DB, every: EVERY, samples }, null, 1)); fs.rmSync(OUT + '.partial', { force: true });
console.log('db monitor samples:', samples.length);
