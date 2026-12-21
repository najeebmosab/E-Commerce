#!/bin/bash
# Validation loop on the throw-away copy: stop the simulation API, restore the copy from the pre-simulation backup,
# start the API again, then run the generator against it. Usage: reset-and-run-copy.sh <backup.bak> <scratch dir> [simulate.mjs args]
set -e
BAK="$1"; SC="$2"; shift 2
cd "$(dirname "$0")"
PID=$(netstat -ano -p tcp | grep ":7081 .*LISTENING" | awk '{print $5}' | head -1 || true)
[ -n "$PID" ] && taskkill //PID $PID //F >/dev/null && sleep 2
bash restore-copy.sh "$BAK"
rm -rf "$SC/mail"
(SIM_DB=ECommerce_Test_SimCheck SCRATCH="$SC" bash start-sim-api.sh > "$SC.log" 2>&1 &)
for i in $(seq 1 30); do curl -s -m2 http://localhost:7081/api/v1/health | grep -q Healthy && break; sleep 1; done
node simulate.mjs --base http://localhost:7081 --db ECommerce_Test_SimCheck "$@"
