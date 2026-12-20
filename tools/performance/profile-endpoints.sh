#!/bin/bash
# Sequential 200 requests per endpoint; SQL cost per request from the plan cache of the throwaway database only.
B=http://localhost:5090/api/v1; DB=ECommerce_Test_PerfAudit
run(){ name="$1"; url="$2"; sqlcmd -S . -E -C -I -d $DB -Q "ALTER DATABASE SCOPED CONFIGURATION CLEAR PROCEDURE_CACHE" >/dev/null
  curl -s -o /dev/null "$B/$url"; sqlcmd -S . -E -C -I -d $DB -Q "ALTER DATABASE SCOPED CONFIGURATION CLEAR PROCEDURE_CACHE" >/dev/null
  for i in $(seq 1 200); do curl -s -o /dev/null "$B/$url"; done
  r=$(sqlcmd -S . -E -C -I -d $DB -h -1 -W -s"," -i tools/performance/sql-per-endpoint.sql | head -1)
  echo "$name | $r"; }
echo "endpoint | sql_commands,cpu_ms,reads,elapsed_ms for 200 requests"
run store store; run categories categories; run brands brands
run "list p1" "products?pageSize=24"; run "list filtered" "products?category=main-2&minPrice=50&maxPrice=300&inStock=true&sort=price_asc"
run search "products?q=Product%2012"; run detail products/product-250
