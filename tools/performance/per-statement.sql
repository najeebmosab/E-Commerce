SET NOCOUNT ON;
SELECT qs.execution_count AS n, qs.total_worker_time/qs.execution_count AS cpu_us, qs.total_logical_reads/qs.execution_count AS reads,
 LEFT(REPLACE(SUBSTRING(st.text,(qs.statement_start_offset/2)+1,120),CHAR(10),' '),120) AS stmt
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st CROSS APPLY sys.dm_exec_plan_attributes(qs.plan_handle) pa
WHERE pa.attribute='dbid' AND pa.value = DB_ID() ORDER BY qs.total_worker_time DESC;
