SET NOCOUNT ON;
SELECT TOP 8 qs.execution_count AS execs, qs.total_worker_time/1000 AS cpu_ms, qs.total_worker_time/qs.execution_count AS avg_cpu_us, qs.total_logical_reads/qs.execution_count AS avg_reads,
 LEFT(REPLACE(REPLACE(st.text,CHAR(10),' '),CHAR(13),' '),230) AS q
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
WHERE st.text LIKE N'%Products%' OR st.text LIKE N'%FROM Products%' ORDER BY qs.total_worker_time DESC;
