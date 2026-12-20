SET NOCOUNT ON;
SELECT SUM(qs.execution_count) AS sql_commands, SUM(qs.total_worker_time)/1000 AS cpu_ms, SUM(qs.total_logical_reads) AS reads, SUM(qs.total_elapsed_time)/1000 AS elapsed_ms
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_plan_attributes(qs.plan_handle) pa
WHERE pa.attribute='dbid' AND pa.value = DB_ID();
