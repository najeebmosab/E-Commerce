using Microsoft.Data.SqlClient;

namespace ECommerce.IntegrationTests;

/// <summary>
/// T-DB-01: every rule that docs/database/DATABASE_CONSTRAINTS.md says the database enforces rejects a
/// violating statement. Each case runs on a small valid data set inside a transaction that is rolled back.
/// </summary>
public class DatabaseConstraintTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private const string Customer = "'11111111-1111-1111-1111-111111111111'";
    private const string Other = "'22222222-2222-2222-2222-222222222222'";

    /// <summary>A valid data set. Ids are looked up into variables, so cases do not depend on identity values.</summary>
    private const string Arrange = $"""
        SET XACT_ABORT OFF;
        INSERT AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount, FullName)
        VALUES ({Customer}, N'a@example.com', N'A@EXAMPLE.COM', N'a@example.com', N'A@EXAMPLE.COM', 0, 0, 0, 0, 0, N'A'),
               ({Other}, N'b@example.com', N'B@EXAMPLE.COM', N'b@example.com', N'B@EXAMPLE.COM', 0, 0, 0, 0, 0, N'B');
        DECLARE @adminRole uniqueidentifier = (SELECT Id FROM AspNetRoles WHERE Name = N'Admin');
        DECLARE @customerRole uniqueidentifier = (SELECT Id FROM AspNetRoles WHERE Name = N'Customer');
        INSERT AspNetUserRoles (UserId, RoleId) VALUES ({Customer}, @customerRole);

        INSERT Categories ([Level], Slug) VALUES (1, 'main');
        DECLARE @main int = SCOPE_IDENTITY();
        INSERT Categories (ParentId, [Level], Slug) VALUES (@main, 2, 'sub');
        DECLARE @sub int = SCOPE_IDENTITY();

        INSERT Products (CategoryId, Slug) VALUES (@sub, 'p1');
        DECLARE @product int = SCOPE_IDENTITY();
        INSERT Products (CategoryId, Slug) VALUES (@sub, 'p2');
        DECLARE @product2 int = SCOPE_IDENTITY();
        INSERT ProductOptions (ProductId, Position) VALUES (@product, 1);
        DECLARE @option int = SCOPE_IDENTITY();
        INSERT ProductOptionValues (ProductId, OptionId) VALUES (@product, @option);
        DECLARE @value int = SCOPE_IDENTITY();
        INSERT ProductVariants (ProductId, Sku, Option1ValueId, Price) VALUES (@product, N'SKU-1', @value, 10);
        DECLARE @variant int = SCOPE_IDENTITY();
        INSERT InventoryItems (VariantId, Quantity) VALUES (@variant, 5);
        INSERT ProductImages (ProductId, StorageKey, ContentType, SizeBytes, Width, Height, IsPrimary) VALUES (@product, 'a.webp', 'image/webp', 1, 1, 1, 1);

        INSERT Carts (CustomerId) VALUES ({Customer});
        DECLARE @cart int = SCOPE_IDENTITY();
        INSERT CartItems (CartId, VariantId, Quantity, UnitPriceSeen) VALUES (@cart, @variant, 1, 10);
        INSERT CustomerAddresses (UserId, Label, RecipientName, Phone, City, Street, Building, IsDefault) VALUES ({Customer}, N'Home', N'A', N'0', N'C', N'S', N'1', 1);
        INSERT Coupons (Code, [Type], [Value], UsageLimit, StartsAtUtc, EndsAtUtc) VALUES (N'SAVE10', 'Percent', 10, 1, '2026-01-01', '2027-01-01');
        DECLARE @coupon int = SCOPE_IDENTITY();

        INSERT Orders (OrderNumber, CustomerId, Status, PaymentStatus, PaymentMethod, LanguageCode, IdempotencyKey, RequestHash, Subtotal, DiscountAmount, DeliveryFee, GrandTotal, TaxRate, TaxAmount,
            ShipRecipientName, ShipPhone, ShipCity, ShipStreet, ShipBuilding, CustomerName, CustomerEmail, SellerName, SellerEmail, SellerPhone, SellerAddress)
        VALUES ('TS-1', {Customer}, 'Confirmed', 'Pending', 'CashOnDelivery', 'en', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 0x00, 100, 0, 30, 130, 18, 19.83,
            N'A', N'0', N'C', N'S', N'1', N'A', N'a@example.com', N'T', N't@example.com', N'0', N'x');
        DECLARE @order int = SCOPE_IDENTITY();
        INSERT Invoices (OrderId, InvoiceNumber) VALUES (@order, 'INV-1');
        INSERT CouponRedemptions (CouponId, OrderId, DiscountAmount) VALUES (@coupon, @order, 0);
        INSERT EmailOutbox ([Type], OrderId, RecipientEmail, LanguageCode) VALUES ('OrderConfirmed', @order, N'a@example.com', 'en');
        INSERT StockMovements (VariantId, [Type], QuantityChange, QuantityAfter, OrderId) VALUES (@variant, 'OrderPlaced', -1, 5, @order);
        INSERT PaymentAttempts (OrderId, SessionReference, ProviderTransactionId, Amount, Status, IsApplied, NeedsRefund, CompletedAtUtc)
        VALUES (@order, 's1', 'tx1', 130, 'Succeeded', 1, 1, SYSUTCDATETIME());
        DECLARE @attempt int = SCOPE_IDENTITY();
        INSERT PaymentNotifications (EventId, SessionReference, ProviderTransactionId, Outcome, Amount, Currency, PayloadHash, PaymentAttemptId, Result)
        VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 's1', 'tx1', 'Succeeded', 130, 'ILS', 0x00, @attempt, 'Applied');
        INSERT Refunds (OrderId, PaymentAttemptId, Amount, Note, RecordedByUserId) VALUES (@order, @attempt, 130, N'n', {Customer});
        """;

    /// <summary>The seeded order with some columns replaced, under a new number and idempotency key.</summary>
    private static string CopyOfOrder(string overrides)
    {
        const string columns = "OrderNumber, CustomerId, Status, PaymentStatus, PaymentMethod, LanguageCode, IdempotencyKey, RequestHash, Subtotal, DiscountAmount, DeliveryFee, GrandTotal, TaxRate, TaxAmount, ShipRecipientName, ShipPhone, ShipCity, ShipStreet, ShipBuilding, CustomerName, CustomerEmail, SellerName, SellerEmail, SellerPhone, SellerAddress, PaidAtUtc, PaymentExpiresAtUtc, StockRestoredAtUtc";
        var values = columns.Split(", ").ToDictionary(c => c, c => c);
        values["OrderNumber"] = "'TS-2'";
        values["IdempotencyKey"] = "NEWID()";
        foreach (var pair in overrides.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var parts = pair.Split('=', 2, StringSplitOptions.TrimEntries);
            values[parts[0]] = parts[1];
        }

        return $"INSERT Orders ({columns}) SELECT {string.Join(", ", values.Values)} FROM Orders WHERE Id = @order;";
    }

    private static readonly Dictionary<string, (string Constraint, string Sql)> Cases = new()
    {
        ["stock cannot go negative"] = ("CK_InventoryItems_Quantity", "UPDATE InventoryItems SET Quantity = -1 WHERE VariantId = @variant;"),
        ["SKU is unique ignoring case"] = ("UQ_ProductVariants_Sku", "INSERT ProductVariants (ProductId, Sku, Price) VALUES (@product2, N'sku-1', 10);"),
        ["a main category has no parent"] = ("CK_Categories_Level", "INSERT Categories (ParentId, [Level], Slug) VALUES (@main, 1, 'x');"),
        ["a subcategory cannot be a parent"] = ("FK_Categories_Parent", "INSERT Categories (ParentId, [Level], Slug) VALUES (@sub, 2, 'x');"),
        ["a third option is refused"] = ("CK_ProductOptions_Position", "INSERT ProductOptions (ProductId, Position) VALUES (@product, 3);"),
        ["an option position is used once"] = ("UQ_ProductOptions_Product_Position", "INSERT ProductOptions (ProductId, Position) VALUES (@product, 1);"),
        ["an option value belongs to its product"] = ("FK_ProductVariants_Option1Value", "INSERT ProductVariants (ProductId, Sku, Option1ValueId, Price) VALUES (@product2, N'S2', @value, 10);"),
        ["one variant per combination"] = ("UQ_ProductVariants_Combination", "INSERT ProductVariants (ProductId, Sku, Option1ValueId, Price) VALUES (@product, N'S2', @value, 10);"),
        ["price is above zero"] = ("CK_ProductVariants_Price", "UPDATE ProductVariants SET Price = 0 WHERE Id = @variant;"),
        ["one primary image"] = ("UX_ProductImages_OnePrimary", "INSERT ProductImages (ProductId, StorageKey, ContentType, SizeBytes, Width, Height, IsPrimary) VALUES (@product, 'b.webp', 'image/webp', 1, 1, 1, 1);"),
        ["one role per user"] = ("UX_AspNetUserRoles_OneRolePerUser", $"INSERT AspNetUserRoles (UserId, RoleId) VALUES ({Customer}, @adminRole);"),
        ["e-mail is unique"] = ("EmailIndex", $"UPDATE AspNetUsers SET NormalizedEmail = N'A@EXAMPLE.COM' WHERE Id = {Other};"),
        ["one cart per customer"] = ("UQ_Carts_CustomerId", $"INSERT Carts (CustomerId) VALUES ({Customer});"),
        ["one cart line per variant"] = ("PK_CartItems", "INSERT CartItems (CartId, VariantId, Quantity, UnitPriceSeen) VALUES (@cart, @variant, 1, 10);"),
        ["one default address"] = ("UX_CustomerAddresses_OneDefault", $"INSERT CustomerAddresses (UserId, Label, RecipientName, Phone, City, Street, Building, IsDefault) VALUES ({Customer}, N'W', N'A', N'0', N'C', N'S', N'1', 1);"),
        ["one order per idempotency key"] = ("UQ_Orders_Customer_IdempotencyKey", CopyOfOrder("IdempotencyKey = IdempotencyKey")),
        ["total is subtotal minus discount plus delivery"] = ("CK_Orders_GrandTotal", CopyOfOrder("GrandTotal = 999")),
        ["discount cannot exceed subtotal"] = ("CK_Orders_Amounts", CopyOfOrder("DiscountAmount = 101; GrandTotal = 29; TaxAmount = 0")),
        ["delivered must be paid"] = ("CK_Orders_StatusCombination", CopyOfOrder("Status = 'Delivered'")),
        ["a confirmed electronic order is paid"] = ("CK_Orders_ElectronicIsPaid", CopyOfOrder("PaymentMethod = 'Electronic'")),
        ["cash is not collected before delivery"] = ("CK_Orders_CodPaidOnDelivery", CopyOfOrder("PaymentStatus = 'Paid'; PaidAtUtc = SYSUTCDATETIME()")),
        ["a zero total is never pending"] = ("CK_Orders_ZeroTotal", CopyOfOrder("DiscountAmount = 100; DeliveryFee = 0; GrandTotal = 0; TaxAmount = 0")),
        ["a paid order records when"] = ("CK_Orders_PaidHasTime", CopyOfOrder("Status = 'Delivered'; PaymentStatus = 'Paid'")),
        ["a cancelled order restored its stock"] = ("CK_Orders_StockRestored", CopyOfOrder("Status = 'Cancelled'; PaymentStatus = 'Voided'")),
        ["stock is taken once per order line"] = ("UX_StockMovements_OncePerOrderLine", "INSERT StockMovements (VariantId, [Type], QuantityChange, QuantityAfter, OrderId) VALUES (@variant, 'OrderPlaced', -1, 4, @order);"),
        ["a delivery failure needs a reason"] = ("CK_OrderStatusHistory_FailureReason", "INSERT OrderStatusHistory (OrderId, ToStatus, PaymentStatusAfter, ActorType) VALUES (@order, 'DeliveryFailed', 'Voided', 'System');"),
        ["coupon uses stay within the limit"] = ("CK_Coupons_RedeemedCount", "UPDATE Coupons SET RedeemedCount = 2 WHERE Id = @coupon;"),
        ["a percentage is at most 100"] = ("CK_Coupons_Value", "UPDATE Coupons SET [Value] = 101 WHERE Id = @coupon;"),
        ["one coupon per order"] = ("UQ_CouponRedemptions_OrderId", "INSERT CouponRedemptions (CouponId, OrderId, DiscountAmount) VALUES (@coupon, @order, 0);"),
        ["one applied charge per order"] = ("UX_PaymentAttempts_OneApplied", "INSERT PaymentAttempts (OrderId, SessionReference, Amount, Status, IsApplied, CompletedAtUtc) VALUES (@order, 's2', 130, 'Succeeded', 1, SYSUTCDATETIME());"),
        ["a gateway transaction counts once"] = ("UX_PaymentAttempts_ProviderTransaction", "INSERT PaymentAttempts (OrderId, SessionReference, ProviderTransactionId, Amount) VALUES (@order, 's2', 'tx1', 130);"),
        ["a notification is processed once"] = ("UQ_PaymentNotifications_EventId", "INSERT PaymentNotifications (EventId, SessionReference, ProviderTransactionId, Outcome, Amount, Currency, PayloadHash, Result) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 's1', 'tx1', 'Succeeded', 130, 'ILS', 0x00, 'NoChange');"),
        ["a charge is refunded once"] = ("UQ_Refunds_PaymentAttemptId", $"INSERT Refunds (OrderId, PaymentAttemptId, Amount, Note, RecordedByUserId) VALUES (@order, @attempt, 130, N'n', {Customer});"),
        ["one invoice per order"] = ("UQ_Invoices_OrderId", "INSERT Invoices (OrderId, InvoiceNumber) VALUES (@order, 'INV-2');"),
        ["one e-mail per order event"] = ("UQ_EmailOutbox_Order_Type", "INSERT EmailOutbox ([Type], OrderId, RecipientEmail, LanguageCode) VALUES ('OrderConfirmed', @order, N'a@example.com', 'en');"),
        ["tax rate is at most 100"] = ("CK_StoreSettings_TaxRate", "UPDATE StoreSettings SET TaxRate = 101;"),
        ["low stock threshold is not negative"] = ("CK_StoreSettings_Threshold", "UPDATE StoreSettings SET LowStockThreshold = -1;"),
        ["delivery fee is not negative"] = ("CK_StoreSettings_Delivery", "UPDATE StoreSettings SET DeliveryFee = -1;"),
        ["there is only one settings row"] = ("CK_StoreSettings_SingleRow", "INSERT StoreSettings (Id, StoreName, ContactEmail, ContactPhone, [Address], DeliveryFee) VALUES (2, N'x', N'x', N'x', N'x', 0);"),
        ["a manual adjustment needs a note"] = ("CK_StockMovements_AdjustmentNote", "INSERT StockMovements (VariantId, [Type], QuantityChange, QuantityAfter) VALUES (@variant, 'Adjustment', 1, 6);"),
    };

    public static TheoryData<string> CaseNames => [.. Cases.Keys];

    [Fact]
    public async Task The_arranged_data_is_valid() => await RunRolledBack("SELECT 1;");

    [Theory]
    [MemberData(nameof(CaseNames))]
    public async Task Database_rejects(string rule)
    {
        var (constraint, sql) = Cases[rule];

        var exception = await Assert.ThrowsAsync<SqlException>(() => RunRolledBack(sql));

        Assert.Contains(constraint, exception.Message);
    }

    private async Task RunRolledBack(string statement)
    {
        await using var connection = new SqlConnection(database.ConnectionString);
        await connection.OpenAsync(Token);
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync(Token);
        await using var command = new SqlCommand(Arrange + "\n" + statement, connection, transaction);
        await command.ExecuteNonQueryAsync(Token);
        // Disposing the transaction without committing rolls everything back.
    }
}
