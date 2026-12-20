-- Marks a THROWAWAY database as a performance test database. Run only against ECommerce_Test_* databases.
-- sqlcmd -S . -E -C -I -d ECommerce_Test_PerfAudit -i tools/performance/mark-test-db.sql
IF DB_NAME() NOT LIKE 'ECommerce[_]Test[_]%' BEGIN RAISERROR('refusing: not an ECommerce_Test_* database',16,1); RETURN; END
IF EXISTS (SELECT 1 FROM sys.extended_properties WHERE class=0 AND name='PerfTestDatabase')
  EXEC sp_updateextendedproperty @name=N'PerfTestDatabase', @value=N'1';
ELSE
  EXEC sp_addextendedproperty @name=N'PerfTestDatabase', @value=N'1';
