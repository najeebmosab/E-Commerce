# Database Constraints: Which Rule Is Enforced Where

The full constraint text is in [DATA_DICTIONARY.md](DATA_DICTIONARY.md). This page maps business rules to their enforcement so that nothing is assumed to be protected when it is not.

## Enforced by the database

| Rule | Enforcement |
|---|---|
| Stock never negative (BR-INV-01) | `CK_InventoryItems_Quantity`, plus the conditional update |
| SKU unique, any letter case (BR-CAT-04) | `UQ_ProductVariants_Sku` with a case-insensitive collation |
| Two category levels (BR-CAT-02) | `CK_Categories_Level` and `FK_Categories_Parent` to (`Id`, `Level`) |
| At most two options (DEC-016) | `CK_ProductOptions_Position`, `UQ_ProductOptions_Product_Position` |
| A variant's option values belong to its product | Composite foreign keys |
| One variant per option combination | `UQ_ProductVariants_Combination` |
| Price above zero (BR-PRC-01) | `CK_ProductVariants_Price` |
| One primary image | `UX_ProductImages_OnePrimary` |
| One role per user (DEC-004) | `UX_AspNetUserRoles_OneRolePerUser` |
| Unique e-mail | `EmailIndex` (unique) |
| One cart per customer, one line per variant | `UQ_Carts_CustomerId`, `PK_CartItems` |
| One default address | `UX_CustomerAddresses_OneDefault` |
| One order per idempotency key (BR-CHK-05) | `UQ_Orders_Customer_IdempotencyKey` |
| Total = subtotal − discount + delivery | `CK_Orders_GrandTotal`; discount ≤ subtotal in `CK_Orders_Amounts` |
| Legal order/payment status pairs (BR-ORD-01, BR-PAY-01) | `CK_Orders_StatusCombination`, `CK_Orders_ElectronicIsPaid`, `CK_Orders_CodPaidOnDelivery`, `CK_Orders_ZeroTotal` |
| Stock restored exactly when Cancelled (BR-INV-04) | `CK_Orders_StockRestored`, `UX_StockMovements_OncePerOrderLine` |
| Delivery failure has a reason (OQ-16) | `CK_OrderStatusHistory_FailureReason` |
| Coupon usage within limit (BR-PRC-05) | `CK_Coupons_RedeemedCount`, plus the conditional update |
| Coupon value ranges (BR-PRC-03) | `CK_Coupons_Value` |
| One coupon per order | `UQ_CouponRedemptions_OrderId` |
| One applied charge per order (BR-PAY-04) | `UX_PaymentAttempts_OneApplied` |
| A gateway transaction counted once | `UX_PaymentAttempts_ProviderTransaction` |
| A notification processed once | `UQ_PaymentNotifications_EventId` |
| A charge refunded at most once | `UQ_Refunds_PaymentAttemptId` |
| One invoice per order, unique number (BR-PRC-07) | `UQ_Invoices_OrderId`, `UQ_Invoices_InvoiceNumber` |
| One e-mail per order event (AC-NTF-01) | `UQ_EmailOutbox_Order_Type` |
| Settings ranges (BR-SET-02) | `CK_StoreSettings_*`, single row |
| Manual adjustment needs a note and an actor (BR-INV-05) | `CK_StockMovements_AdjustmentNote` |

## Enforced by the application only

SQL Server cannot express these simply; each needs a test.

| Rule | Where |
|---|---|
| Allowed status *transitions* (the database checks states, not paths) | Domain state machine, under the order lock |
| An English translation exists | Product, category, option and image handlers |
| Publishing needs a category, an image, an active variant with a price | `PublishProduct` |
| A variant sets a value for each option the product defines, from the right option | Variant handler |
| A product's variants all use the same options | Variant handler |
| Category or brand in use cannot be deleted (friendly message; the foreign key is the backstop) | Delete handlers |
| Usage limit cannot be set below the number already redeemed | Coupon handler (constraint as backstop) |
| Invoice total equals order total | Rendered from the order; no copy to diverge |
| Order lines add up to the subtotal | `Order` aggregate on creation |
| Category names unique among siblings | Category handler |
| At most 10 addresses per customer, 8 images per product, 50 lines per guest cart | Handlers |
| A published product keeps an image and an active variant | Image and variant handlers |
| Append-only tables are never updated | No update code path; the application database user is also denied `UPDATE`/`DELETE` on `AuditLogEntries`, `StockMovements`, `OrderStatusHistory`, `Refunds` |
