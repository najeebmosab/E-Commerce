# Entity Relationship Diagrams

Split by area. Only key columns are shown; all columns are in [DATA_DICTIONARY.md](DATA_DICTIONARY.md). Identity's claim, login and token tables are omitted.

## Accounts

```mermaid
erDiagram
    AspNetUsers ||--|| AspNetUserRoles : "has one"
    AspNetRoles ||--o{ AspNetUserRoles : "assigned"
    AspNetUsers ||--o{ AuthSessions : "signs in"
    AuthSessions ||--o{ RefreshTokens : "rotates"
    AspNetUsers ||--o{ CustomerAddresses : "saves"
    AspNetUsers ||--o| Carts : "owns"
    AspNetUsers ||--o{ Orders : "places"
    AspNetUsers {
        uniqueidentifier Id PK
        nvarchar NormalizedEmail UK
        nvarchar FullName
        bit IsActive
    }
    AuthSessions {
        uniqueidentifier Id PK
        uniqueidentifier UserId FK
        datetime2 RevokedAtUtc
    }
    RefreshTokens {
        bigint Id PK
        uniqueidentifier SessionId FK
        binary TokenHash UK
        datetime2 ConsumedAtUtc
    }
```

## Catalog and inventory

```mermaid
erDiagram
    Categories ||--o{ Categories : "parent of (2 levels)"
    Categories ||--|{ CategoryTranslations : "named"
    Categories ||--o{ Products : "contains"
    Brands |o--o{ Products : "labels"
    Products ||--|{ ProductTranslations : "described"
    Products ||--o{ ProductOptions : "max 2"
    ProductOptions ||--|{ ProductOptionTranslations : "named"
    ProductOptions ||--|{ ProductOptionValues : "offers"
    ProductOptionValues ||--|{ ProductOptionValueTranslations : "named"
    Products ||--|{ ProductVariants : "sold as"
    ProductOptionValues |o--o{ ProductVariants : "option 1 / 2"
    Products ||--o{ ProductImages : "pictured"
    ProductImages ||--|{ ProductImageTranslations : "alt text"
    ProductVariants ||--|| InventoryItems : "stocked"
    ProductVariants ||--o{ StockMovements : "history"
    Products {
        int Id PK
        int CategoryId FK
        int BrandId FK
        varchar Slug UK
        varchar Status
    }
    ProductVariants {
        int Id PK
        int ProductId FK
        nvarchar Sku UK
        decimal Price
        bit IsActive
    }
    InventoryItems {
        int VariantId PK
        int Quantity
    }
```

## Cart and coupons

```mermaid
erDiagram
    Carts ||--o{ CartItems : "holds"
    ProductVariants ||--o{ CartItems : "in"
    Coupons ||--o{ CouponRedemptions : "used by"
    Orders ||--o| CouponRedemptions : "uses"
    Carts {
        int Id PK
        uniqueidentifier CustomerId UK
    }
    Coupons {
        int Id PK
        nvarchar Code UK
        int UsageLimit
        int RedeemedCount
    }
```

## Orders and payments

```mermaid
erDiagram
    Orders ||--|{ OrderItems : "lines"
    ProductVariants ||--o{ OrderItems : "snapshot of"
    Orders ||--|{ OrderStatusHistory : "history"
    Orders ||--o| Invoices : "billed"
    Orders ||--o{ PaymentAttempts : "charged by"
    PaymentAttempts ||--o{ PaymentNotifications : "reported by"
    PaymentAttempts ||--o| Refunds : "refunded by"
    Orders ||--o{ StockMovements : "moves"
    Orders ||--o{ EmailOutbox : "notifies"
    Orders {
        int Id PK
        varchar OrderNumber UK
        uniqueidentifier CustomerId FK
        varchar Status
        varchar PaymentStatus
        decimal GrandTotal
        uniqueidentifier IdempotencyKey
    }
    PaymentAttempts {
        int Id PK
        int OrderId FK
        varchar SessionReference
        varchar Status
        bit IsApplied
        bit NeedsRefund
    }
    PaymentNotifications {
        bigint Id PK
        uniqueidentifier EventId UK
        varchar Result
    }
```

`StoreSettings` (one row) and `AuditLogEntries` (references the acting user only) stand alone.
