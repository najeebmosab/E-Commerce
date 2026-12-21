#!/bin/bash
# Re-creates the throw-away validation copy ECommerce_Test_SimCheck from a backup of ECommerce_Dev. Usage: restore-copy.sh <backup.bak>
set -e
D='C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\DATA'
sqlcmd -S localhost -E -C -Q "IF DB_ID('ECommerce_Test_SimCheck') IS NOT NULL BEGIN ALTER DATABASE ECommerce_Test_SimCheck SET SINGLE_USER WITH ROLLBACK IMMEDIATE; END
RESTORE DATABASE ECommerce_Test_SimCheck FROM DISK='$1' WITH REPLACE, MOVE 'ECommerce_Dev' TO '$D\ECommerce_Test_SimCheck.mdf', MOVE 'ECommerce_Dev_log' TO '$D\ECommerce_Test_SimCheck_log.ldf'; ALTER DATABASE ECommerce_Test_SimCheck SET MULTI_USER;" | tail -1
