#!/bin/bash
# usage: sample-process.sh <pid> <seconds-interval> <count> <csv>  -> time, working set MB, private MB, handles, threads, free RAM MB
echo "t,wsMB,privateMB,handles,threads,freeRamMB" > "$4"
for i in $(seq 1 "$3"); do
  powershell -NoProfile -Command "\$p=Get-Process -Id $1; \$f=(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1KB; '{0},{1},{2},{3},{4},{5}' -f (Get-Date -Format s),[math]::Round(\$p.WorkingSet64/1MB),[math]::Round(\$p.PrivateMemorySize64/1MB),\$p.HandleCount,\$p.Threads.Count,[math]::Round(\$f)" >> "$4"
  sleep "$2"
done
