// Resource trend sampler for soak runs: API process (working set, private bytes, handles, threads, CPU seconds),
// SQL Server process memory, committed memory %, paging %, free RAM, free disk, test-database size and open connections.
// Usage: PERF_DB=ECommerce_Test_PerfAudit node sample-system.mjs --pid <apiPid> --seconds 1800 --interval 20 --out file.csv
// Local only; reads counters, changes nothing. (GC counts are not collected: no dotnet-counters on this machine.)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PID = Number(arg('pid')); const SECONDS = Number(arg('seconds', 600)); const INTERVAL = Number(arg('interval', 20)) * 1000; const OUT = arg('out');
const DB = process.env.PERF_DB ?? arg('db');
if (!/^ECommerce_Test_[A-Za-z0-9_]+$/.test(DB ?? '')) { console.error('refusing: PERF_DB must be an ECommerce_Test_* database'); process.exit(2); }
const ps = `
$p=Get-Process -Id ${PID}; $s=Get-Process sqlservr -ErrorAction SilentlyContinue | Select-Object -First 1
$c=(Get-Counter '\\Memory\\% Committed Bytes In Use','\\Paging File(_Total)\\% Usage').CounterSamples
'{0},{1},{2},{3},{4},{5},{6},{7},{8}' -f [math]::Round($p.WorkingSet64/1MB),[math]::Round($p.PrivateMemorySize64/1MB),$p.HandleCount,$p.Threads.Count,[math]::Round($p.CPU,1),[math]::Round($s.WorkingSet64/1MB),[math]::Round($c[0].CookedValue,1),[math]::Round($c[1].CookedValue,1),[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1KB)`;
const sql = (q) => execFileSync('sqlcmd', ['-S', '.', '-E', '-C', '-I', '-d', DB, '-h', '-1', '-W', '-s', ',', '-Q', 'SET NOCOUNT ON;' + q], { encoding: 'utf8' }).trim();
fs.writeFileSync(OUT, 'time,apiWsMB,apiPrivateMB,apiHandles,apiThreads,apiCpuSec,sqlWsMB,committedPct,pagingPct,freeRamMB,diskFreeGB,dbSizeMB,dbSessions\n');
const end = Date.now() + SECONDS * 1000;
while (Date.now() < end) {
  try {
    const a = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim();
    const f = fs.statfsSync('C:/'); const disk = (f.bavail * f.bsize / 1e9).toFixed(1);
    const dbSize = sql(`SELECT CAST(SUM(size)*8/1024.0 AS INT) FROM sys.database_files`);
    const sessions = sql(`SELECT COUNT(*) FROM sys.dm_exec_sessions WHERE database_id=DB_ID() AND is_user_process=1`);
    fs.appendFileSync(OUT, `${new Date().toISOString()},${a},${disk},${dbSize},${sessions}\n`);
  } catch (e) { fs.appendFileSync(OUT, `${new Date().toISOString()},error ${String(e.message).slice(0, 60).replace(/,/g, ';')}\n`); }
  await new Promise((r) => setTimeout(r, INTERVAL));
}
