SET NOCOUNT ON;
SELECT TOP 1 CAST(qp.query_plan AS nvarchar(max))
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st CROSS APPLY sys.dm_exec_query_plan(qs.plan_handle) qp
WHERE CHARINDEX(N'MIN([p].[Price]) AS [Cheapest]', st.text) > 0 ORDER BY qs.total_worker_time DESC;
