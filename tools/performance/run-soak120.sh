#!/bin/bash
# 120-minute mixed soak against a throwaway database, with process, database and wait monitoring. Heavy: run nothing else.
# usage: SCRATCH=<dir> PERF_ADMIN_EMAIL=... PERF_ADMIN_PASSWORD=... bash run-soak120.sh [seconds=7200] [vus=60]
set -u
: "${SCRATCH:?}"; : "${PERF_ADMIN_PASSWORD:?}"; export PERF_DB="${PERF_DB:-ECommerce_Test_PerfAudit}"
SECS="${1:-7200}"; VUS="${2:-60}"; HERE="$(cd "$(dirname "$0")" && pwd)"; RAW="$HERE/../../docs/performance/raw"; TAG="${TAG:-r6-soak120}"
bash "$HERE/startapi-perf.sh" > "$SCRATCH/$TAG-api.log" 2>&1 &
for i in $(seq 1 60); do sleep 2; curl -s -o /dev/null -w "%{http_code}" http://localhost:5090/health/ready | grep -q 200 && break; done
PID=$(netstat -ano -p tcp | grep ":5090 " | grep LISTEN | awk '{print $5}' | head -1); echo "api pid $PID"; echo "$PID" > "$SCRATCH/$TAG.pid"
sleep 5
bash "$HERE/sample-process.sh" "$PID" 30 $((SECS/30+4)) "$RAW/$TAG-resources.csv" &
node "$HERE/soak-db-monitor.mjs" --db "$PERF_DB" --seconds $((SECS+90)) --every 60 --out "$RAW/$TAG-db.json" &
node "$HERE/sql-waits.mjs" --db "$PERF_DB" --seconds $((SECS+60)) --out "$RAW/$TAG-sqlwaits.json" &
node "$HERE/mixed.mjs" --vus "$VUS" --seconds "$SECS" --pid "$PID" --out "$RAW/$TAG-mixed.json" > "$SCRATCH/$TAG-mixed.log" 2>&1
echo "mixed finished: $?"
wait %2 %3 %4 2>/dev/null
sqlcmd -S . -E -C -I -d "$PERF_DB" -h -1 -W -i "$(cd "$HERE/../reconciliation" && pwd -W)/reconcile-orders.sql" > "$RAW/$TAG-reconcile.txt" 2>&1
powershell -NoProfile -Command "Stop-Process -Id $PID -Force"
cp "$SCRATCH/$TAG-api.log" "$RAW/$TAG-api.log"
echo "$TAG complete" > "$SCRATCH/$TAG.done"
