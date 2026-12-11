# Indexing Strategy

Index for the queries the 16 pages actually run; measure before adding more. Definitions are in [schema.sql](schema.sql).

| Query | Index used |
|---|---|
| Storefront list, newest first, published only | `IX_Products_Status_PublishedAt` (covers category, brand, slug) |
| Filter by category or brand | `IX_Products_CategoryId`, `IX_Products_BrandId` |
| Product page by slug | `UQ_Products_Slug` |
| Price filter and sort, in-stock filter | `UQ_ProductVariants_Combination` (leading `ProductId`), `PK_InventoryItems` |
| Name search | `IX_ProductTranslations_Language_Name` |
| Admin search by SKU | `UQ_ProductVariants_Sku` |
| Low and out of stock | `IX_InventoryItems_Quantity` |
| Stock history of a variant | `IX_StockMovements_Variant_CreatedAt` |
| My orders | `IX_Orders_CustomerId_PlacedAt` |
| Admin orders, all or by status | `IX_Orders_PlacedAt`, `IX_Orders_Status_PlacedAt` |
| Order by number | `UQ_Orders_OrderNumber` |
| Expiry sweep (every minute) | `IX_Orders_PendingExpiry` (filtered, stays tiny) |
| Dashboard and order list: refunds owed | `IX_PaymentAttempts_NeedsRefund` (filtered) joined to `UQ_Refunds_PaymentAttemptId` |
| Admin orders by payment status | `IX_Orders_PaymentStatus_PlacedAt` |
| Dashboard: gross collected revenue, total and by day | `IX_Orders_Collected` (filtered on collected orders, covers total and method) |
| Dashboard: refunds by day | `IX_Refunds_RecordedAtUtc`, joined to the applied payment attempt |
| Dashboard: orders placed per day | `IX_Orders_PlacedAt` |
| Dashboard: best sellers | `IX_Orders_PaidStatus`, `IX_OrderItems_ProductId` |
| Dashboard: customer count, newest customers | `IX_AspNetUsers_CreatedAtUtc`, `IX_AspNetUserRoles_RoleId` |
| Refresh a session | `UQ_RefreshTokens_TokenHash` |
| Per-request session check | `PK_AuthSessions`, `PK_AspNetUsers` |
| Payment notification | `IX_PaymentAttempts_SessionReference`, `UQ_PaymentNotifications_EventId` |
| Outbox poll | `IX_EmailOutbox_Pending` (filtered) |
| Activity log | `IX_AuditLogEntries_CreatedAt` |

## Known limits

- Name search uses `LIKE '%term%'`, which scans translations. Acceptable for a catalog of hundreds of products; full-text search is not justified.
- Sorting by price computes the lowest active variant price per product. If it misses the target in [QUALITY_GATES.md](../testing/QUALITY_GATES.md), add a maintained `MinPrice` column. Not before.

## Query rules

- Lists use projections (`Select`) and `AsNoTracking`; no lazy loading.
- Every list is paginated; the server caps the page size.
- Sort orders end with the primary key, so pages are stable (AC-CAT-08).
