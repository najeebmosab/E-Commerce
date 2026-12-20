SET NOCOUNT ON;
SELECT TOP 1 REPLACE(REPLACE(st.text,CHAR(13),''),CHAR(10),' ') AS q
FROM sys.dm_exec_query_stats qs CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
WHERE CHARINDEX(N'@min decimal', st.text) > 0 AND CHARINDEX(N'SELECT [p].[Id]', st.text) > 0 ORDER BY qs.total_worker_time DESC;
SELECT name, value_in_use FROM sys.configurations WHERE name IN ('max degree of parallelism','cost threshold for parallelism','max server memory (MB)');
