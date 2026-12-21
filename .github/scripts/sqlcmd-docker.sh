#!/usr/bin/env bash
# Runs sqlcmd inside the throw-away SQL Server container, so the runner needs no SQL tools of its own.
# Used through E2E_SQLCMD by e2e/database.ts and e2e/start-api.mjs.
exec docker exec -i mssql /opt/mssql-tools18/bin/sqlcmd "$@"
