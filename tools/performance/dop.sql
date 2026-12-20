SET NOCOUNT ON;
SELECT TOP 6 qs.execution_count, qs.last_dop, qs.max_dop, qs.total_worker_time/qs.execution_count AS avg_cpu_us, qs.total_elapsed_time/qs.execution_count AS avg_elapsed_us,
  LEFT(REPLACE(st.text,CHAR(10),' '),60) AS q
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
WHERE CHARINDEX(N'FROM [Products]', st.text) > 0 ORDER BY qs.total_worker_time DESC;
