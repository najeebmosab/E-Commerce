SET NOCOUNT ON;
SELECT TOP 1 REPLACE(REPLACE(SUBSTRING(st.text,(qs.statement_start_offset/2)+1,2400),CHAR(13),''),CHAR(10),' ')
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
WHERE CHARINDEX(N'MIN([p].[Price]) AS [Cheapest]', st.text) > 0 ORDER BY qs.total_worker_time DESC;
