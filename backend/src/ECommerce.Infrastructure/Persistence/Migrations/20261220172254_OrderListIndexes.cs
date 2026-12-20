using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ECommerce.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class OrderListIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // DROP_EXISTING rebuilds each index in one step, so the table is never without it and the data is not touched
            // (review M1, Round 5). The rebuild still takes a schema lock on Orders: run it in a maintenance window on a large table.
            Rebuild(migrationBuilder, "IX_Orders_CustomerId_PlacedAt", "[CustomerId], [PlacedAtUtc] DESC, [Id] DESC");
            Rebuild(migrationBuilder, "IX_Orders_PaymentStatus_PlacedAt", "[PaymentStatus], [PlacedAtUtc] DESC, [Id] DESC");
            Rebuild(migrationBuilder, "IX_Orders_PlacedAt", "[PlacedAtUtc] DESC, [Id] DESC");
            Rebuild(migrationBuilder, "IX_Orders_Status_PlacedAt", "[Status], [PlacedAtUtc] DESC, [Id] DESC");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            Rebuild(migrationBuilder, "IX_Orders_CustomerId_PlacedAt", "[CustomerId], [PlacedAtUtc] DESC");
            Rebuild(migrationBuilder, "IX_Orders_PaymentStatus_PlacedAt", "[PaymentStatus], [PlacedAtUtc] DESC");
            Rebuild(migrationBuilder, "IX_Orders_PlacedAt", "[PlacedAtUtc] DESC");
            Rebuild(migrationBuilder, "IX_Orders_Status_PlacedAt", "[Status], [PlacedAtUtc] DESC");
        }

        private static void Rebuild(MigrationBuilder migrationBuilder, string name, string columns) =>
            migrationBuilder.Sql($"CREATE INDEX [{name}] ON [Orders] ({columns}) WITH (DROP_EXISTING = ON);");
    }
}
