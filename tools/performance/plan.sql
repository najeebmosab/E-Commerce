SET NOCOUNT ON;
SET STATISTICS TIME ON; SET STATISTICS IO ON;
DECLARE @p int=0, @p1 int=24;
SELECT [p].[Id] FROM [Products] AS [p] WHERE [p].[Status] = 'Published' AND EXISTS (SELECT 1 FROM [ProductVariants] AS [p0] WHERE [p].[Id] = [p0].[ProductId] AND [p0].[IsActive] = CAST(1 AS bit))
ORDER BY (SELECT MIN([p3].[Price]) FROM [ProductVariants] AS [p3] WHERE [p].[Id] = [p3].[ProductId] AND [p3].[IsActive] = CAST(1 AS bit)), [p].[Id] OFFSET @p ROWS FETCH NEXT @p1 ROWS ONLY;
