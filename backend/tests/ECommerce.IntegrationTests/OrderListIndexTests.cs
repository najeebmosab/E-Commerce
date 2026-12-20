using Microsoft.Data.SqlClient;

namespace ECommerce.IntegrationTests;

/// <summary>
/// Order lists sort by (PlacedAtUtc DESC, Id DESC). Without Id DESC in the index the server cannot read a page straight off
/// it: it scanned the whole index and sorted (259 reads against 2 on 58,000 orders, performance audit round 4).
/// </summary>
public class OrderListIndexTests : IAsyncLifetime
{
    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync() => await _own.InitializeAsync();

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    [Theory]
    [InlineData("IX_Orders_PlacedAt", "PlacedAtUtc:D,Id:D")]
    [InlineData("IX_Orders_Status_PlacedAt", "Status:A,PlacedAtUtc:D,Id:D")]
    [InlineData("IX_Orders_PaymentStatus_PlacedAt", "PaymentStatus:A,PlacedAtUtc:D,Id:D")]
    [InlineData("IX_Orders_CustomerId_PlacedAt", "CustomerId:A,PlacedAtUtc:D,Id:D")]
    public async Task The_index_ends_with_the_list_sort_order(string index, string expected)
    {
        await using var connection = new SqlConnection(_own.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT STRING_AGG(c.name + ':' + IIF(ic.is_descending_key = 1, 'D', 'A'), ',') WITHIN GROUP (ORDER BY ic.key_ordinal)
            FROM sys.indexes i
            JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE i.object_id = OBJECT_ID('Orders') AND i.name = @name
            """;
        command.Parameters.AddWithValue("@name", index);
        Assert.Equal(expected, (string?)await command.ExecuteScalarAsync(TestContext.Current.CancellationToken));
    }
}
