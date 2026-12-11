/* =====================================================================
   e-ecommerc: SQL Server schema REFERENCE (SQL Server 2022, level 160)

   Status: design artifact from Phase 03. It has been syntax-parsed only.
   It has NOT been executed against any database.

   In Phase 04 the schema is created by EF Core migrations
   (see MIGRATION_STRATEGY.md). This file is what those migrations must
   produce; it is not run by the application.

   Conventions
     - All timestamps are UTC, datetime2(3), suffix "Utc".
     - Money is decimal(18,2) in ILS. Never float.
     - Enumerations are short strings guarded by CHECK constraints.
     - Foreign keys are NO ACTION unless a cascade is written explicitly.
   ===================================================================== */

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ---------- Sequences ---------- */

CREATE SEQUENCE dbo.OrderNumberSequence AS int START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE dbo.InvoiceNumberSequence AS int START WITH 1 INCREMENT BY 1;
GO

/* =====================================================================
   1. Identity (ASP.NET Core Identity, schema version 2, Guid keys)
   The application adds columns to AspNetUsers only.
   ===================================================================== */

CREATE TABLE dbo.AspNetRoles (
    Id                uniqueidentifier  NOT NULL CONSTRAINT PK_AspNetRoles PRIMARY KEY,
    Name              nvarchar(256)     NULL,
    NormalizedName    nvarchar(256)     NULL,
    ConcurrencyStamp  nvarchar(max)     NULL
);
CREATE UNIQUE INDEX RoleNameIndex ON dbo.AspNetRoles (NormalizedName) WHERE NormalizedName IS NOT NULL;

CREATE TABLE dbo.AspNetUsers (
    Id                    uniqueidentifier   NOT NULL CONSTRAINT PK_AspNetUsers PRIMARY KEY,
    UserName              nvarchar(256)      NULL,
    NormalizedUserName    nvarchar(256)      NULL,
    Email                 nvarchar(256)      NULL,
    NormalizedEmail       nvarchar(256)      NULL,
    EmailConfirmed        bit                NOT NULL,
    PasswordHash          nvarchar(max)      NULL,
    SecurityStamp         nvarchar(max)      NULL,
    ConcurrencyStamp      nvarchar(max)      NULL,
    PhoneNumber           nvarchar(30)       NULL,
    PhoneNumberConfirmed  bit                NOT NULL,
    TwoFactorEnabled      bit                NOT NULL,
    LockoutEnd            datetimeoffset(7)  NULL,
    LockoutEnabled        bit                NOT NULL,
    AccessFailedCount     int                NOT NULL,
    FullName              nvarchar(100)      NOT NULL,
    PreferredLanguage     char(2)            NOT NULL CONSTRAINT DF_AspNetUsers_PreferredLanguage DEFAULT 'en',
    IsActive              bit                NOT NULL CONSTRAINT DF_AspNetUsers_IsActive DEFAULT 1,
    CreatedAtUtc          datetime2(3)       NOT NULL CONSTRAINT DF_AspNetUsers_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    DeactivatedAtUtc      datetime2(3)       NULL,
    CONSTRAINT CK_AspNetUsers_PreferredLanguage CHECK (PreferredLanguage IN ('en', 'ar', 'he'))
);
CREATE UNIQUE INDEX UserNameIndex ON dbo.AspNetUsers (NormalizedUserName) WHERE NormalizedUserName IS NOT NULL;
/* Identity does not make email unique in the database by default. We do. */
CREATE UNIQUE INDEX EmailIndex ON dbo.AspNetUsers (NormalizedEmail) WHERE NormalizedEmail IS NOT NULL;
CREATE INDEX IX_AspNetUsers_CreatedAtUtc ON dbo.AspNetUsers (CreatedAtUtc DESC);

CREATE TABLE dbo.AspNetUserRoles (
    UserId  uniqueidentifier  NOT NULL,
    RoleId  uniqueidentifier  NOT NULL,
    CONSTRAINT PK_AspNetUserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_AspNetUserRoles_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES dbo.AspNetUsers (Id) ON DELETE CASCADE,
    CONSTRAINT FK_AspNetUserRoles_AspNetRoles_RoleId FOREIGN KEY (RoleId) REFERENCES dbo.AspNetRoles (Id) ON DELETE CASCADE
);
CREATE INDEX IX_AspNetUserRoles_RoleId ON dbo.AspNetUserRoles (RoleId);
/* Exactly one role per user (DEC-004). */
CREATE UNIQUE INDEX UX_AspNetUserRoles_OneRolePerUser ON dbo.AspNetUserRoles (UserId);

CREATE TABLE dbo.AspNetUserClaims (
    Id          int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_AspNetUserClaims PRIMARY KEY,
    UserId      uniqueidentifier  NOT NULL,
    ClaimType   nvarchar(max)     NULL,
    ClaimValue  nvarchar(max)     NULL,
    CONSTRAINT FK_AspNetUserClaims_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES dbo.AspNetUsers (Id) ON DELETE CASCADE
);
CREATE INDEX IX_AspNetUserClaims_UserId ON dbo.AspNetUserClaims (UserId);

CREATE TABLE dbo.AspNetUserLogins (
    LoginProvider        nvarchar(450)     NOT NULL,
    ProviderKey          nvarchar(450)     NOT NULL,
    ProviderDisplayName  nvarchar(max)     NULL,
    UserId               uniqueidentifier  NOT NULL,
    CONSTRAINT PK_AspNetUserLogins PRIMARY KEY (LoginProvider, ProviderKey),
    CONSTRAINT FK_AspNetUserLogins_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES dbo.AspNetUsers (Id) ON DELETE CASCADE
);
CREATE INDEX IX_AspNetUserLogins_UserId ON dbo.AspNetUserLogins (UserId);

CREATE TABLE dbo.AspNetUserTokens (
    UserId         uniqueidentifier  NOT NULL,
    LoginProvider  nvarchar(450)     NOT NULL,
    Name           nvarchar(450)     NOT NULL,
    Value          nvarchar(max)     NULL,
    CONSTRAINT PK_AspNetUserTokens PRIMARY KEY (UserId, LoginProvider, Name),
    CONSTRAINT FK_AspNetUserTokens_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES dbo.AspNetUsers (Id) ON DELETE CASCADE
);

CREATE TABLE dbo.AspNetRoleClaims (
    Id          int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_AspNetRoleClaims PRIMARY KEY,
    RoleId      uniqueidentifier  NOT NULL,
    ClaimType   nvarchar(max)     NULL,
    ClaimValue  nvarchar(max)     NULL,
    CONSTRAINT FK_AspNetRoleClaims_AspNetRoles_RoleId FOREIGN KEY (RoleId) REFERENCES dbo.AspNetRoles (Id) ON DELETE CASCADE
);
CREATE INDEX IX_AspNetRoleClaims_RoleId ON dbo.AspNetRoleClaims (RoleId);
GO

/* =====================================================================
   2. Sessions and addresses
   ===================================================================== */

CREATE TABLE dbo.AuthSessions (
    Id                    uniqueidentifier  NOT NULL CONSTRAINT PK_AuthSessions PRIMARY KEY,
    UserId                uniqueidentifier  NOT NULL,
    CreatedAtUtc          datetime2(3)      NOT NULL CONSTRAINT DF_AuthSessions_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    LastUsedAtUtc         datetime2(3)      NOT NULL CONSTRAINT DF_AuthSessions_LastUsedAtUtc DEFAULT SYSUTCDATETIME(),
    AbsoluteExpiresAtUtc  datetime2(3)      NOT NULL,
    RevokedAtUtc          datetime2(3)      NULL,
    RevokedReason         varchar(24)       NULL,
    UserAgent             nvarchar(256)     NULL,
    CONSTRAINT FK_AuthSessions_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES dbo.AspNetUsers (Id),
    CONSTRAINT CK_AuthSessions_Revocation CHECK (
        (RevokedAtUtc IS NULL AND RevokedReason IS NULL) OR (RevokedAtUtc IS NOT NULL AND RevokedReason IS NOT NULL)),
    CONSTRAINT CK_AuthSessions_RevokedReason CHECK (
        RevokedReason IN ('Logout', 'TokenReuse', 'PasswordChanged', 'PasswordReset', 'Deactivated'))
);
CREATE INDEX IX_AuthSessions_UserId_Active ON dbo.AuthSessions (UserId) WHERE RevokedAtUtc IS NULL;
CREATE INDEX IX_AuthSessions_AbsoluteExpiresAtUtc ON dbo.AuthSessions (AbsoluteExpiresAtUtc);

CREATE TABLE dbo.RefreshTokens (
    Id             bigint            NOT NULL IDENTITY(1,1) CONSTRAINT PK_RefreshTokens PRIMARY KEY,
    SessionId      uniqueidentifier  NOT NULL,
    TokenHash      binary(32)        NOT NULL,
    IssuedAtUtc    datetime2(3)      NOT NULL CONSTRAINT DF_RefreshTokens_IssuedAtUtc DEFAULT SYSUTCDATETIME(),
    ExpiresAtUtc   datetime2(3)      NOT NULL,
    ConsumedAtUtc  datetime2(3)      NULL,
    CONSTRAINT FK_RefreshTokens_AuthSessions_SessionId FOREIGN KEY (SessionId) REFERENCES dbo.AuthSessions (Id) ON DELETE CASCADE,
    CONSTRAINT UQ_RefreshTokens_TokenHash UNIQUE (TokenHash),
    CONSTRAINT CK_RefreshTokens_Expiry CHECK (ExpiresAtUtc > IssuedAtUtc)
);
CREATE INDEX IX_RefreshTokens_SessionId ON dbo.RefreshTokens (SessionId);
/* At most one usable refresh token per session. */
CREATE UNIQUE INDEX UX_RefreshTokens_OneUnconsumed ON dbo.RefreshTokens (SessionId) WHERE ConsumedAtUtc IS NULL;

CREATE TABLE dbo.CustomerAddresses (
    Id             int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_CustomerAddresses PRIMARY KEY,
    UserId         uniqueidentifier  NOT NULL,
    Label          nvarchar(40)      NOT NULL,
    RecipientName  nvarchar(100)     NOT NULL,
    Phone          nvarchar(30)      NOT NULL,
    City           nvarchar(80)      NOT NULL,
    Street         nvarchar(120)     NOT NULL,
    Building       nvarchar(40)      NOT NULL,
    PostalCode     nvarchar(20)      NULL,
    Notes          nvarchar(300)     NULL,
    IsDefault      bit               NOT NULL CONSTRAINT DF_CustomerAddresses_IsDefault DEFAULT 0,
    CreatedAtUtc   datetime2(3)      NOT NULL CONSTRAINT DF_CustomerAddresses_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    UpdatedAtUtc   datetime2(3)      NOT NULL CONSTRAINT DF_CustomerAddresses_UpdatedAtUtc DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_CustomerAddresses_AspNetUsers_UserId FOREIGN KEY (UserId) REFERENCES dbo.AspNetUsers (Id)
);
CREATE INDEX IX_CustomerAddresses_UserId ON dbo.CustomerAddresses (UserId);
CREATE UNIQUE INDEX UX_CustomerAddresses_OneDefault ON dbo.CustomerAddresses (UserId) WHERE IsDefault = 1;
GO

/* =====================================================================
   3. Catalog
   ===================================================================== */

CREATE TABLE dbo.Categories (
    Id           int           NOT NULL IDENTITY(1,1) CONSTRAINT PK_Categories PRIMARY KEY,
    ParentId     int           NULL,
    [Level]      tinyint       NOT NULL,
    /* Always 1 for a child, so the composite FK below only accepts a main category as parent. */
    ParentLevel  AS (CAST(CASE WHEN ParentId IS NULL THEN NULL ELSE 1 END AS tinyint)) PERSISTED,
    Slug         varchar(120)  NOT NULL,
    SortOrder    int           NOT NULL CONSTRAINT DF_Categories_SortOrder DEFAULT 0,
    CreatedAtUtc datetime2(3)  NOT NULL CONSTRAINT DF_Categories_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion   rowversion    NOT NULL,
    CONSTRAINT UQ_Categories_Id_Level UNIQUE (Id, [Level]),
    CONSTRAINT UQ_Categories_Slug UNIQUE (Slug),
    CONSTRAINT CK_Categories_Level CHECK (([Level] = 1 AND ParentId IS NULL) OR ([Level] = 2 AND ParentId IS NOT NULL)),
    CONSTRAINT FK_Categories_Parent FOREIGN KEY (ParentId, ParentLevel) REFERENCES dbo.Categories (Id, [Level])
);
CREATE INDEX IX_Categories_ParentId ON dbo.Categories (ParentId);

CREATE TABLE dbo.CategoryTranslations (
    CategoryId    int            NOT NULL,
    LanguageCode  char(2)        NOT NULL,
    Name          nvarchar(100)  NOT NULL,
    CONSTRAINT PK_CategoryTranslations PRIMARY KEY (CategoryId, LanguageCode),
    CONSTRAINT FK_CategoryTranslations_Categories_CategoryId FOREIGN KEY (CategoryId) REFERENCES dbo.Categories (Id) ON DELETE CASCADE,
    CONSTRAINT CK_CategoryTranslations_Language CHECK (LanguageCode IN ('en', 'ar', 'he')),
    CONSTRAINT CK_CategoryTranslations_Name CHECK (LEN(Name) > 0)
);

CREATE TABLE dbo.Brands (
    Id           int            NOT NULL IDENTITY(1,1) CONSTRAINT PK_Brands PRIMARY KEY,
    Name         nvarchar(100)  NOT NULL,
    CreatedAtUtc datetime2(3)   NOT NULL CONSTRAINT DF_Brands_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion   rowversion     NOT NULL,
    CONSTRAINT UQ_Brands_Name UNIQUE (Name),
    CONSTRAINT CK_Brands_Name CHECK (LEN(Name) > 0)
);

CREATE TABLE dbo.Products (
    Id              int           NOT NULL IDENTITY(1,1) CONSTRAINT PK_Products PRIMARY KEY,
    CategoryId      int           NOT NULL,
    BrandId         int           NULL,
    Slug            varchar(160)  NOT NULL,
    Status          varchar(12)   NOT NULL CONSTRAINT DF_Products_Status DEFAULT 'Draft',
    CreatedAtUtc    datetime2(3)  NOT NULL CONSTRAINT DF_Products_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    UpdatedAtUtc    datetime2(3)  NOT NULL CONSTRAINT DF_Products_UpdatedAtUtc DEFAULT SYSUTCDATETIME(),
    PublishedAtUtc  datetime2(3)  NULL,
    RowVersion      rowversion    NOT NULL,
    CONSTRAINT UQ_Products_Slug UNIQUE (Slug),
    CONSTRAINT FK_Products_Categories_CategoryId FOREIGN KEY (CategoryId) REFERENCES dbo.Categories (Id),
    CONSTRAINT FK_Products_Brands_BrandId FOREIGN KEY (BrandId) REFERENCES dbo.Brands (Id),
    CONSTRAINT CK_Products_Status CHECK (Status IN ('Draft', 'Published', 'Archived')),
    CONSTRAINT CK_Products_PublishedAt CHECK (Status <> 'Published' OR PublishedAtUtc IS NOT NULL)
);
CREATE INDEX IX_Products_Status_PublishedAt ON dbo.Products (Status, PublishedAtUtc DESC) INCLUDE (CategoryId, BrandId, Slug);
CREATE INDEX IX_Products_CategoryId ON dbo.Products (CategoryId);
CREATE INDEX IX_Products_BrandId ON dbo.Products (BrandId);

CREATE TABLE dbo.ProductTranslations (
    ProductId     int             NOT NULL,
    LanguageCode  char(2)         NOT NULL,
    Name          nvarchar(150)   NOT NULL,
    Description   nvarchar(4000)  NULL,
    CONSTRAINT PK_ProductTranslations PRIMARY KEY (ProductId, LanguageCode),
    CONSTRAINT FK_ProductTranslations_Products_ProductId FOREIGN KEY (ProductId) REFERENCES dbo.Products (Id) ON DELETE CASCADE,
    CONSTRAINT CK_ProductTranslations_Language CHECK (LanguageCode IN ('en', 'ar', 'he')),
    CONSTRAINT CK_ProductTranslations_Name CHECK (LEN(Name) > 0)
);
CREATE INDEX IX_ProductTranslations_Language_Name ON dbo.ProductTranslations (LanguageCode, Name);

/* At most two options per product (DEC-016): Position is 1 or 2 and unique per product. */
CREATE TABLE dbo.ProductOptions (
    Id         int      NOT NULL IDENTITY(1,1) CONSTRAINT PK_ProductOptions PRIMARY KEY,
    ProductId  int      NOT NULL,
    Position   tinyint  NOT NULL,
    CONSTRAINT UQ_ProductOptions_Product_Position UNIQUE (ProductId, Position),
    CONSTRAINT UQ_ProductOptions_Product_Id UNIQUE (ProductId, Id),
    CONSTRAINT FK_ProductOptions_Products_ProductId FOREIGN KEY (ProductId) REFERENCES dbo.Products (Id),
    CONSTRAINT CK_ProductOptions_Position CHECK (Position IN (1, 2))
);

CREATE TABLE dbo.ProductOptionTranslations (
    OptionId      int           NOT NULL,
    LanguageCode  char(2)       NOT NULL,
    Name          nvarchar(50)  NOT NULL,
    CONSTRAINT PK_ProductOptionTranslations PRIMARY KEY (OptionId, LanguageCode),
    CONSTRAINT FK_ProductOptionTranslations_ProductOptions_OptionId FOREIGN KEY (OptionId) REFERENCES dbo.ProductOptions (Id) ON DELETE CASCADE,
    CONSTRAINT CK_ProductOptionTranslations_Language CHECK (LanguageCode IN ('en', 'ar', 'he'))
);

CREATE TABLE dbo.ProductOptionValues (
    Id         int         NOT NULL IDENTITY(1,1) CONSTRAINT PK_ProductOptionValues PRIMARY KEY,
    ProductId  int         NOT NULL,
    OptionId   int         NOT NULL,
    SortOrder  int         NOT NULL CONSTRAINT DF_ProductOptionValues_SortOrder DEFAULT 0,
    SwatchHex  char(7)     NULL,
    CONSTRAINT UQ_ProductOptionValues_Product_Id UNIQUE (ProductId, Id),
    CONSTRAINT FK_ProductOptionValues_ProductOptions FOREIGN KEY (ProductId, OptionId) REFERENCES dbo.ProductOptions (ProductId, Id),
    CONSTRAINT CK_ProductOptionValues_SwatchHex CHECK (SwatchHex IS NULL OR SwatchHex LIKE '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')
);
CREATE INDEX IX_ProductOptionValues_OptionId ON dbo.ProductOptionValues (OptionId);

CREATE TABLE dbo.ProductOptionValueTranslations (
    OptionValueId  int           NOT NULL,
    LanguageCode   char(2)       NOT NULL,
    Name           nvarchar(50)  NOT NULL,
    CONSTRAINT PK_ProductOptionValueTranslations PRIMARY KEY (OptionValueId, LanguageCode),
    CONSTRAINT FK_ProductOptionValueTranslations_Values FOREIGN KEY (OptionValueId) REFERENCES dbo.ProductOptionValues (Id) ON DELETE CASCADE,
    CONSTRAINT CK_ProductOptionValueTranslations_Language CHECK (LanguageCode IN ('en', 'ar', 'he'))
);

CREATE TABLE dbo.ProductVariants (
    Id              int            NOT NULL IDENTITY(1,1) CONSTRAINT PK_ProductVariants PRIMARY KEY,
    ProductId       int            NOT NULL,
    Sku             nvarchar(64)   COLLATE Latin1_General_100_CI_AS NOT NULL,
    Option1ValueId  int            NULL,
    Option2ValueId  int            NULL,
    Price           decimal(18,2)  NOT NULL,
    IsActive        bit            NOT NULL CONSTRAINT DF_ProductVariants_IsActive DEFAULT 1,
    CreatedAtUtc    datetime2(3)   NOT NULL CONSTRAINT DF_ProductVariants_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion      rowversion     NOT NULL,
    /* SKU is unique across all products, ignoring case, including inactive ones (BR-CAT-04). */
    CONSTRAINT UQ_ProductVariants_Sku UNIQUE (Sku),
    /* SQL Server treats NULLs as equal here, so a product has at most one variant without options. */
    CONSTRAINT UQ_ProductVariants_Combination UNIQUE (ProductId, Option1ValueId, Option2ValueId),
    CONSTRAINT FK_ProductVariants_Products_ProductId FOREIGN KEY (ProductId) REFERENCES dbo.Products (Id),
    CONSTRAINT FK_ProductVariants_Option1Value FOREIGN KEY (ProductId, Option1ValueId) REFERENCES dbo.ProductOptionValues (ProductId, Id),
    CONSTRAINT FK_ProductVariants_Option2Value FOREIGN KEY (ProductId, Option2ValueId) REFERENCES dbo.ProductOptionValues (ProductId, Id),
    CONSTRAINT CK_ProductVariants_Price CHECK (Price > 0),
    CONSTRAINT CK_ProductVariants_Options CHECK (Option2ValueId IS NULL OR Option1ValueId IS NOT NULL),
    CONSTRAINT CK_ProductVariants_Sku CHECK (LEN(Sku) > 0)
);

CREATE TABLE dbo.ProductImages (
    Id             int           NOT NULL IDENTITY(1,1) CONSTRAINT PK_ProductImages PRIMARY KEY,
    ProductId      int           NOT NULL,
    OptionValueId  int           NULL,
    StorageKey     varchar(100)  NOT NULL,
    ContentType    varchar(32)   NOT NULL,
    SizeBytes      int           NOT NULL,
    Width          int           NOT NULL,
    Height         int           NOT NULL,
    IsPrimary      bit           NOT NULL CONSTRAINT DF_ProductImages_IsPrimary DEFAULT 0,
    SortOrder      int           NOT NULL CONSTRAINT DF_ProductImages_SortOrder DEFAULT 0,
    CreatedAtUtc   datetime2(3)  NOT NULL CONSTRAINT DF_ProductImages_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_ProductImages_StorageKey UNIQUE (StorageKey),
    CONSTRAINT FK_ProductImages_Products_ProductId FOREIGN KEY (ProductId) REFERENCES dbo.Products (Id),
    CONSTRAINT FK_ProductImages_OptionValue FOREIGN KEY (ProductId, OptionValueId) REFERENCES dbo.ProductOptionValues (ProductId, Id),
    CONSTRAINT CK_ProductImages_ContentType CHECK (ContentType IN ('image/webp')),
    CONSTRAINT CK_ProductImages_Size CHECK (SizeBytes > 0 AND Width > 0 AND Height > 0)
);
CREATE INDEX IX_ProductImages_ProductId_SortOrder ON dbo.ProductImages (ProductId, SortOrder);
CREATE UNIQUE INDEX UX_ProductImages_OnePrimary ON dbo.ProductImages (ProductId) WHERE IsPrimary = 1;

CREATE TABLE dbo.ProductImageTranslations (
    ImageId       int            NOT NULL,
    LanguageCode  char(2)        NOT NULL,
    AltText       nvarchar(200)  NOT NULL,
    CONSTRAINT PK_ProductImageTranslations PRIMARY KEY (ImageId, LanguageCode),
    CONSTRAINT FK_ProductImageTranslations_ProductImages_ImageId FOREIGN KEY (ImageId) REFERENCES dbo.ProductImages (Id) ON DELETE CASCADE,
    CONSTRAINT CK_ProductImageTranslations_Language CHECK (LanguageCode IN ('en', 'ar', 'he'))
);
GO

/* =====================================================================
   4. Carts (signed-in customers; guest carts live in the browser)
   ===================================================================== */

CREATE TABLE dbo.Carts (
    Id            int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_Carts PRIMARY KEY,
    CustomerId    uniqueidentifier  NOT NULL,
    LastMergeKey  uniqueidentifier  NULL,
    UpdatedAtUtc  datetime2(3)      NOT NULL CONSTRAINT DF_Carts_UpdatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion    rowversion        NOT NULL,
    CONSTRAINT UQ_Carts_CustomerId UNIQUE (CustomerId),
    CONSTRAINT FK_Carts_AspNetUsers_CustomerId FOREIGN KEY (CustomerId) REFERENCES dbo.AspNetUsers (Id)
);

CREATE TABLE dbo.CartItems (
    CartId         int            NOT NULL,
    VariantId      int            NOT NULL,
    Quantity       int            NOT NULL,
    UnitPriceSeen  decimal(18,2)  NOT NULL,
    AddedAtUtc     datetime2(3)   NOT NULL CONSTRAINT DF_CartItems_AddedAtUtc DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_CartItems PRIMARY KEY (CartId, VariantId),
    CONSTRAINT FK_CartItems_Carts_CartId FOREIGN KEY (CartId) REFERENCES dbo.Carts (Id) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_ProductVariants_VariantId FOREIGN KEY (VariantId) REFERENCES dbo.ProductVariants (Id),
    CONSTRAINT CK_CartItems_Quantity CHECK (Quantity BETWEEN 1 AND 999),
    CONSTRAINT CK_CartItems_UnitPriceSeen CHECK (UnitPriceSeen > 0)
);
CREATE INDEX IX_CartItems_VariantId ON dbo.CartItems (VariantId);
GO

/* =====================================================================
   5. Coupons
   ===================================================================== */

CREATE TABLE dbo.Coupons (
    Id             int            NOT NULL IDENTITY(1,1) CONSTRAINT PK_Coupons PRIMARY KEY,
    Code           nvarchar(32)   COLLATE Latin1_General_100_CI_AS NOT NULL,
    [Type]         varchar(10)    NOT NULL,
    [Value]        decimal(18,2)  NOT NULL,
    MinSubtotal    decimal(18,2)  NULL,
    UsageLimit     int            NULL,
    RedeemedCount  int            NOT NULL CONSTRAINT DF_Coupons_RedeemedCount DEFAULT 0,
    StartsAtUtc    datetime2(3)   NOT NULL,
    EndsAtUtc      datetime2(3)   NOT NULL,
    IsActive       bit            NOT NULL CONSTRAINT DF_Coupons_IsActive DEFAULT 1,
    CreatedAtUtc   datetime2(3)   NOT NULL CONSTRAINT DF_Coupons_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion     rowversion     NOT NULL,
    CONSTRAINT UQ_Coupons_Code UNIQUE (Code),
    CONSTRAINT CK_Coupons_Type CHECK ([Type] IN ('Percent', 'Fixed')),
    CONSTRAINT CK_Coupons_Value CHECK (([Type] = 'Percent' AND [Value] BETWEEN 1 AND 100) OR ([Type] = 'Fixed' AND [Value] > 0)),
    CONSTRAINT CK_Coupons_MinSubtotal CHECK (MinSubtotal IS NULL OR MinSubtotal >= 0),
    CONSTRAINT CK_Coupons_UsageLimit CHECK (UsageLimit IS NULL OR UsageLimit > 0),
    CONSTRAINT CK_Coupons_RedeemedCount CHECK (RedeemedCount >= 0 AND (UsageLimit IS NULL OR RedeemedCount <= UsageLimit)),
    CONSTRAINT CK_Coupons_Period CHECK (EndsAtUtc > StartsAtUtc)
);
GO

/* =====================================================================
   6. Orders
   ===================================================================== */

CREATE TABLE dbo.Orders (
    Id                   int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_Orders PRIMARY KEY,
    OrderNumber          varchar(20)       NOT NULL,
    CustomerId           uniqueidentifier  NOT NULL,
    Status               varchar(16)       NOT NULL,
    PaymentStatus        varchar(16)       NOT NULL,
    PaymentMethod        varchar(16)       NOT NULL,
    LanguageCode         char(2)           NOT NULL,
    IdempotencyKey       uniqueidentifier  NOT NULL,
    RequestHash          binary(32)        NOT NULL,
    /* Money snapshot (BR-ORD-05). Never recalculated. */
    Subtotal             decimal(18,2)     NOT NULL,
    DiscountAmount       decimal(18,2)     NOT NULL,
    DeliveryFee          decimal(18,2)     NOT NULL,
    GrandTotal           decimal(18,2)     NOT NULL,
    TaxRate              decimal(5,2)      NOT NULL,
    TaxAmount            decimal(18,2)     NOT NULL,
    Currency             char(3)           NOT NULL CONSTRAINT DF_Orders_Currency DEFAULT 'ILS',
    CouponCode           nvarchar(32)      NULL,
    /* Delivery address snapshot */
    ShipRecipientName    nvarchar(100)     NOT NULL,
    ShipPhone            nvarchar(30)      NOT NULL,
    ShipCity             nvarchar(80)      NOT NULL,
    ShipStreet           nvarchar(120)     NOT NULL,
    ShipBuilding         nvarchar(40)      NOT NULL,
    ShipPostalCode       nvarchar(20)      NULL,
    ShipNotes            nvarchar(300)     NULL,
    /* Customer and seller snapshot for the invoice */
    CustomerName         nvarchar(100)     NOT NULL,
    CustomerEmail        nvarchar(256)     NOT NULL,
    SellerName           nvarchar(100)     NOT NULL,
    SellerEmail          nvarchar(256)     NOT NULL,
    SellerPhone          nvarchar(30)      NOT NULL,
    SellerAddress        nvarchar(300)     NOT NULL,

    PlacedAtUtc          datetime2(3)      NOT NULL CONSTRAINT DF_Orders_PlacedAtUtc DEFAULT SYSUTCDATETIME(),
    PaymentExpiresAtUtc  datetime2(3)      NULL,
    PaidAtUtc            datetime2(3)      NULL,
    StockRestoredAtUtc   datetime2(3)      NULL,
    RowVersion           rowversion        NOT NULL,

    CONSTRAINT UQ_Orders_OrderNumber UNIQUE (OrderNumber),
    /* One order per checkout attempt (BR-CHK-05). */
    CONSTRAINT UQ_Orders_Customer_IdempotencyKey UNIQUE (CustomerId, IdempotencyKey),
    CONSTRAINT FK_Orders_AspNetUsers_CustomerId FOREIGN KEY (CustomerId) REFERENCES dbo.AspNetUsers (Id),
    CONSTRAINT CK_Orders_Status CHECK (Status IN ('PendingPayment', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'DeliveryFailed', 'Cancelled')),
    CONSTRAINT CK_Orders_PaymentStatus CHECK (PaymentStatus IN ('Pending', 'Paid', 'Voided', 'RefundRequired', 'Refunded')),
    CONSTRAINT CK_Orders_PaymentMethod CHECK (PaymentMethod IN ('CashOnDelivery', 'Electronic')),
    CONSTRAINT CK_Orders_Language CHECK (LanguageCode IN ('en', 'ar', 'he')),
    CONSTRAINT CK_Orders_Currency CHECK (Currency = 'ILS'),
    CONSTRAINT CK_Orders_Amounts CHECK (Subtotal > 0 AND DiscountAmount >= 0 AND DiscountAmount <= Subtotal AND DeliveryFee >= 0),
    CONSTRAINT CK_Orders_GrandTotal CHECK (GrandTotal = Subtotal - DiscountAmount + DeliveryFee),
    CONSTRAINT CK_Orders_Tax CHECK (TaxRate >= 0 AND TaxRate <= 100 AND TaxAmount >= 0 AND TaxAmount <= GrandTotal),
    /* Only these order/payment combinations can exist. See STATE_MACHINES.md. */
    CONSTRAINT CK_Orders_StatusCombination CHECK (
           (Status = 'PendingPayment' AND PaymentStatus = 'Pending' AND PaymentMethod = 'Electronic' AND GrandTotal > 0)
        OR (Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus IN ('Pending', 'Paid'))
        OR (Status = 'Delivered' AND PaymentStatus = 'Paid')
        OR (Status IN ('Cancelled', 'DeliveryFailed') AND PaymentStatus IN ('Voided', 'RefundRequired', 'Refunded'))),
    CONSTRAINT CK_Orders_ElectronicIsPaid CHECK (
        NOT (PaymentMethod = 'Electronic' AND Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus <> 'Paid')),
    CONSTRAINT CK_Orders_CodPaidOnDelivery CHECK (
        NOT (PaymentMethod = 'CashOnDelivery' AND Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus = 'Paid' AND GrandTotal > 0)),
    /* A zero total is settled at placement and can only be Paid or Voided (BR-PRC-02, BR-ORD-04). */
    CONSTRAINT CK_Orders_ZeroTotal CHECK (GrandTotal > 0 OR PaymentStatus IN ('Paid', 'Voided')),
    /* A paid order always records when it was collected (DEC-049). */
    CONSTRAINT CK_Orders_PaidHasTime CHECK (PaymentStatus <> 'Paid' OR PaidAtUtc IS NOT NULL),
    CONSTRAINT CK_Orders_PendingHasDeadline CHECK (Status <> 'PendingPayment' OR PaymentExpiresAtUtc IS NOT NULL),
    CONSTRAINT CK_Orders_StockRestored CHECK (
        (Status = 'Cancelled' AND StockRestoredAtUtc IS NOT NULL) OR (Status <> 'Cancelled' AND StockRestoredAtUtc IS NULL))
);
CREATE INDEX IX_Orders_CustomerId_PlacedAt ON dbo.Orders (CustomerId, PlacedAtUtc DESC);
CREATE INDEX IX_Orders_PlacedAt ON dbo.Orders (PlacedAtUtc DESC);
CREATE INDEX IX_Orders_Status_PlacedAt ON dbo.Orders (Status, PlacedAtUtc DESC);
CREATE INDEX IX_Orders_PendingExpiry ON dbo.Orders (PaymentExpiresAtUtc) WHERE Status = 'PendingPayment';
CREATE INDEX IX_Orders_PaymentStatus_PlacedAt ON dbo.Orders (PaymentStatus, PlacedAtUtc DESC);
/* Revenue is reported by collection time (DEC-049). */
CREATE INDEX IX_Orders_Collected ON dbo.Orders (PaidAtUtc) INCLUDE (GrandTotal, PaymentMethod) WHERE PaidAtUtc IS NOT NULL;
/* Best sellers. */
CREATE INDEX IX_Orders_PaidStatus ON dbo.Orders (Status) WHERE PaymentStatus = 'Paid';

CREATE TABLE dbo.OrderItems (
    Id               int            NOT NULL IDENTITY(1,1) CONSTRAINT PK_OrderItems PRIMARY KEY,
    OrderId          int            NOT NULL,
    VariantId        int            NOT NULL,
    ProductId        int            NOT NULL,
    Sku              nvarchar(64)   NOT NULL,
    ProductNameEn    nvarchar(150)  NOT NULL,
    ProductNameAr    nvarchar(150)  NULL,
    ProductNameHe    nvarchar(150)  NULL,
    OptionsEn        nvarchar(120)  NULL,
    OptionsAr        nvarchar(120)  NULL,
    OptionsHe        nvarchar(120)  NULL,
    ImageStorageKey  varchar(100)   NULL,
    UnitPrice        decimal(18,2)  NOT NULL,
    Quantity         int            NOT NULL,
    LineTotal        decimal(18,2)  NOT NULL,
    CONSTRAINT UQ_OrderItems_Order_Variant UNIQUE (OrderId, VariantId),
    CONSTRAINT FK_OrderItems_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    CONSTRAINT FK_OrderItems_ProductVariants_VariantId FOREIGN KEY (VariantId) REFERENCES dbo.ProductVariants (Id),
    CONSTRAINT FK_OrderItems_Products_ProductId FOREIGN KEY (ProductId) REFERENCES dbo.Products (Id),
    CONSTRAINT CK_OrderItems_Quantity CHECK (Quantity BETWEEN 1 AND 999),
    CONSTRAINT CK_OrderItems_UnitPrice CHECK (UnitPrice > 0),
    CONSTRAINT CK_OrderItems_LineTotal CHECK (LineTotal = UnitPrice * Quantity)
);
CREATE INDEX IX_OrderItems_VariantId ON dbo.OrderItems (VariantId);
CREATE INDEX IX_OrderItems_ProductId ON dbo.OrderItems (ProductId) INCLUDE (OrderId, Quantity);

CREATE TABLE dbo.OrderStatusHistory (
    Id                  bigint            NOT NULL IDENTITY(1,1) CONSTRAINT PK_OrderStatusHistory PRIMARY KEY,
    OrderId             int               NOT NULL,
    FromStatus          varchar(16)       NULL,
    ToStatus            varchar(16)       NOT NULL,
    PaymentStatusAfter  varchar(16)       NOT NULL,
    ActorType           varchar(10)       NOT NULL,
    ActorUserId         uniqueidentifier  NULL,
    Reason              nvarchar(500)     NULL,
    CreatedAtUtc        datetime2(3)      NOT NULL CONSTRAINT DF_OrderStatusHistory_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_OrderStatusHistory_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    CONSTRAINT FK_OrderStatusHistory_AspNetUsers_ActorUserId FOREIGN KEY (ActorUserId) REFERENCES dbo.AspNetUsers (Id),
    CONSTRAINT CK_OrderStatusHistory_Actor CHECK (
        (ActorType = 'System' AND ActorUserId IS NULL) OR (ActorType IN ('Customer', 'Admin') AND ActorUserId IS NOT NULL)),
    CONSTRAINT CK_OrderStatusHistory_FailureReason CHECK (ToStatus <> 'DeliveryFailed' OR (Reason IS NOT NULL AND LEN(Reason) > 0))
);
CREATE INDEX IX_OrderStatusHistory_OrderId ON dbo.OrderStatusHistory (OrderId, CreatedAtUtc);

CREATE TABLE dbo.Invoices (
    Id              int           NOT NULL IDENTITY(1,1) CONSTRAINT PK_Invoices PRIMARY KEY,
    OrderId         int           NOT NULL,
    InvoiceNumber   varchar(20)   NOT NULL,
    IssuedAtUtc     datetime2(3)  NOT NULL CONSTRAINT DF_Invoices_IssuedAtUtc DEFAULT SYSUTCDATETIME(),
    CancelledAtUtc  datetime2(3)  NULL,
    CONSTRAINT UQ_Invoices_OrderId UNIQUE (OrderId),
    CONSTRAINT UQ_Invoices_InvoiceNumber UNIQUE (InvoiceNumber),
    CONSTRAINT FK_Invoices_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id)
);

CREATE TABLE dbo.CouponRedemptions (
    Id              int            NOT NULL IDENTITY(1,1) CONSTRAINT PK_CouponRedemptions PRIMARY KEY,
    CouponId        int            NOT NULL,
    OrderId         int            NOT NULL,
    DiscountAmount  decimal(18,2)  NOT NULL,
    RedeemedAtUtc   datetime2(3)   NOT NULL CONSTRAINT DF_CouponRedemptions_RedeemedAtUtc DEFAULT SYSUTCDATETIME(),
    ReleasedAtUtc   datetime2(3)   NULL,
    CONSTRAINT UQ_CouponRedemptions_OrderId UNIQUE (OrderId),
    CONSTRAINT FK_CouponRedemptions_Coupons_CouponId FOREIGN KEY (CouponId) REFERENCES dbo.Coupons (Id),
    CONSTRAINT FK_CouponRedemptions_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    /* Zero is possible: a small percentage of a very small subtotal rounds to 0.00. */
    CONSTRAINT CK_CouponRedemptions_Discount CHECK (DiscountAmount >= 0)
);
CREATE INDEX IX_CouponRedemptions_CouponId ON dbo.CouponRedemptions (CouponId);
GO

/* =====================================================================
   7. Inventory
   ===================================================================== */

/* Kept apart from ProductVariants so that sales do not invalidate an
   administrator's concurrency token while editing a product. */
CREATE TABLE dbo.InventoryItems (
    VariantId     int           NOT NULL CONSTRAINT PK_InventoryItems PRIMARY KEY,
    Quantity      int           NOT NULL CONSTRAINT DF_InventoryItems_Quantity DEFAULT 0,
    UpdatedAtUtc  datetime2(3)  NOT NULL CONSTRAINT DF_InventoryItems_UpdatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion    rowversion    NOT NULL,
    CONSTRAINT FK_InventoryItems_ProductVariants_VariantId FOREIGN KEY (VariantId) REFERENCES dbo.ProductVariants (Id),
    CONSTRAINT CK_InventoryItems_Quantity CHECK (Quantity >= 0)
);
CREATE INDEX IX_InventoryItems_Quantity ON dbo.InventoryItems (Quantity);

CREATE TABLE dbo.StockMovements (
    Id               bigint            NOT NULL IDENTITY(1,1) CONSTRAINT PK_StockMovements PRIMARY KEY,
    VariantId        int               NOT NULL,
    [Type]           varchar(16)       NOT NULL,
    QuantityChange   int               NOT NULL,
    QuantityAfter    int               NOT NULL,
    OrderId          int               NULL,
    ActorUserId      uniqueidentifier  NULL,
    Note             nvarchar(500)     NULL,
    ClientRequestId  uniqueidentifier  NULL,
    CreatedAtUtc     datetime2(3)      NOT NULL CONSTRAINT DF_StockMovements_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_StockMovements_ProductVariants_VariantId FOREIGN KEY (VariantId) REFERENCES dbo.ProductVariants (Id),
    CONSTRAINT FK_StockMovements_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    CONSTRAINT FK_StockMovements_AspNetUsers_ActorUserId FOREIGN KEY (ActorUserId) REFERENCES dbo.AspNetUsers (Id),
    CONSTRAINT CK_StockMovements_Type CHECK ([Type] IN ('Initial', 'Adjustment', 'OrderPlaced', 'OrderCancelled')),
    CONSTRAINT CK_StockMovements_Change CHECK (QuantityChange <> 0 AND QuantityAfter >= 0),
    CONSTRAINT CK_StockMovements_Sign CHECK (
        ([Type] = 'OrderPlaced' AND QuantityChange < 0) OR ([Type] IN ('Initial', 'OrderCancelled') AND QuantityChange > 0) OR [Type] = 'Adjustment'),
    CONSTRAINT CK_StockMovements_OrderLink CHECK ([Type] NOT IN ('OrderPlaced', 'OrderCancelled') OR OrderId IS NOT NULL),
    CONSTRAINT CK_StockMovements_AdjustmentNote CHECK (
        [Type] <> 'Adjustment' OR (Note IS NOT NULL AND LEN(Note) > 0 AND ActorUserId IS NOT NULL AND ClientRequestId IS NOT NULL))
);
CREATE INDEX IX_StockMovements_Variant_CreatedAt ON dbo.StockMovements (VariantId, CreatedAtUtc DESC);
/* Stock is taken once and given back at most once per order line. */
CREATE UNIQUE INDEX UX_StockMovements_OncePerOrderLine ON dbo.StockMovements (OrderId, VariantId, [Type])
    WHERE [Type] IN ('OrderPlaced', 'OrderCancelled');
CREATE UNIQUE INDEX UX_StockMovements_ClientRequestId ON dbo.StockMovements (ClientRequestId) WHERE ClientRequestId IS NOT NULL;
GO

/* =====================================================================
   8. Payments (sandbox only; no card data is stored anywhere)
   ===================================================================== */

CREATE TABLE dbo.PaymentAttempts (
    Id                     int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_PaymentAttempts PRIMARY KEY,
    OrderId                int               NOT NULL,
    SessionReference       varchar(40)       NOT NULL,
    /* Set by the gateway on the first notification. */
    ProviderTransactionId  varchar(64)       NULL,
    /* Set when the customer starts the attempt. NULL for an extra charge reported by the gateway. */
    ClientRequestKey       uniqueidentifier  NULL,
    Amount                 decimal(18,2)     NOT NULL,
    Currency               char(3)           NOT NULL CONSTRAINT DF_PaymentAttempts_Currency DEFAULT 'ILS',
    Status                 varchar(10)       NOT NULL CONSTRAINT DF_PaymentAttempts_Status DEFAULT 'Initiated',
    IsApplied              bit               NOT NULL CONSTRAINT DF_PaymentAttempts_IsApplied DEFAULT 0,
    NeedsRefund            bit               NOT NULL CONSTRAINT DF_PaymentAttempts_NeedsRefund DEFAULT 0,
    CreatedAtUtc           datetime2(3)      NOT NULL CONSTRAINT DF_PaymentAttempts_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    CompletedAtUtc         datetime2(3)      NULL,
    CONSTRAINT UQ_PaymentAttempts_Id_Order UNIQUE (Id, OrderId),
    CONSTRAINT FK_PaymentAttempts_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    CONSTRAINT CK_PaymentAttempts_Status CHECK (Status IN ('Initiated', 'Succeeded', 'Failed')),
    CONSTRAINT CK_PaymentAttempts_Amount CHECK (Amount > 0 AND Currency = 'ILS'),
    CONSTRAINT CK_PaymentAttempts_Applied CHECK (IsApplied = 0 OR Status = 'Succeeded'),
    CONSTRAINT CK_PaymentAttempts_NeedsRefund CHECK (NeedsRefund = 0 OR Status = 'Succeeded'),
    CONSTRAINT CK_PaymentAttempts_Completed CHECK (
        (Status = 'Initiated' AND CompletedAtUtc IS NULL) OR (Status <> 'Initiated' AND CompletedAtUtc IS NOT NULL))
);
CREATE INDEX IX_PaymentAttempts_OrderId ON dbo.PaymentAttempts (OrderId);
/* Charges flagged for refund, including extra charges on orders that stay Paid. */
CREATE INDEX IX_PaymentAttempts_NeedsRefund ON dbo.PaymentAttempts (OrderId) WHERE NeedsRefund = 1;
CREATE INDEX IX_PaymentAttempts_SessionReference ON dbo.PaymentAttempts (SessionReference);
CREATE UNIQUE INDEX UX_PaymentAttempts_Session ON dbo.PaymentAttempts (SessionReference) WHERE ClientRequestKey IS NOT NULL;
CREATE UNIQUE INDEX UX_PaymentAttempts_ClientRequest ON dbo.PaymentAttempts (OrderId, ClientRequestKey) WHERE ClientRequestKey IS NOT NULL;
CREATE UNIQUE INDEX UX_PaymentAttempts_ProviderTransaction ON dbo.PaymentAttempts (ProviderTransactionId) WHERE ProviderTransactionId IS NOT NULL;
/* An order has at most one successful payment applied to it (BR-PAY-04). */
CREATE UNIQUE INDEX UX_PaymentAttempts_OneApplied ON dbo.PaymentAttempts (OrderId) WHERE IsApplied = 1;

CREATE TABLE dbo.PaymentNotifications (
    Id                     bigint            NOT NULL IDENTITY(1,1) CONSTRAINT PK_PaymentNotifications PRIMARY KEY,
    EventId                uniqueidentifier  NOT NULL,
    SessionReference       varchar(40)       NOT NULL,
    ProviderTransactionId  varchar(64)       NOT NULL,
    Outcome                varchar(10)       NOT NULL,
    Amount                 decimal(18,2)     NOT NULL,
    Currency               char(3)           NOT NULL,
    PayloadHash            binary(32)        NOT NULL,
    PaymentAttemptId       int               NULL,
    Result                 varchar(20)       NOT NULL,
    ReceivedAtUtc          datetime2(3)      NOT NULL CONSTRAINT DF_PaymentNotifications_ReceivedAtUtc DEFAULT SYSUTCDATETIME(),
    /* Replay and duplicate protection. */
    CONSTRAINT UQ_PaymentNotifications_EventId UNIQUE (EventId),
    CONSTRAINT FK_PaymentNotifications_PaymentAttempts_AttemptId FOREIGN KEY (PaymentAttemptId) REFERENCES dbo.PaymentAttempts (Id),
    CONSTRAINT CK_PaymentNotifications_Outcome CHECK (Outcome IN ('Succeeded', 'Failed')),
    CONSTRAINT CK_PaymentNotifications_Result CHECK (
        Result IN ('Applied', 'RefundFlagged', 'FailureRecorded', 'NoChange', 'AmountMismatch', 'UnknownSession'))
);
CREATE INDEX IX_PaymentNotifications_SessionReference ON dbo.PaymentNotifications (SessionReference);

CREATE TABLE dbo.Refunds (
    Id                int               NOT NULL IDENTITY(1,1) CONSTRAINT PK_Refunds PRIMARY KEY,
    OrderId           int               NOT NULL,
    PaymentAttemptId  int               NOT NULL,
    Amount            decimal(18,2)     NOT NULL,
    Note              nvarchar(500)     NOT NULL,
    RecordedByUserId  uniqueidentifier  NOT NULL,
    RecordedAtUtc     datetime2(3)      NOT NULL CONSTRAINT DF_Refunds_RecordedAtUtc DEFAULT SYSUTCDATETIME(),
    /* A charge is refunded at most once. */
    CONSTRAINT UQ_Refunds_PaymentAttemptId UNIQUE (PaymentAttemptId),
    CONSTRAINT FK_Refunds_PaymentAttempts FOREIGN KEY (PaymentAttemptId, OrderId) REFERENCES dbo.PaymentAttempts (Id, OrderId),
    CONSTRAINT FK_Refunds_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    CONSTRAINT FK_Refunds_AspNetUsers_RecordedByUserId FOREIGN KEY (RecordedByUserId) REFERENCES dbo.AspNetUsers (Id),
    CONSTRAINT CK_Refunds_Amount CHECK (Amount > 0),
    CONSTRAINT CK_Refunds_Note CHECK (LEN(Note) > 0)
);
CREATE INDEX IX_Refunds_OrderId ON dbo.Refunds (OrderId);
CREATE INDEX IX_Refunds_RecordedAtUtc ON dbo.Refunds (RecordedAtUtc) INCLUDE (Amount, PaymentAttemptId);
GO

/* =====================================================================
   9. Notifications, settings, audit
   ===================================================================== */

CREATE TABLE dbo.EmailOutbox (
    Id                bigint         NOT NULL IDENTITY(1,1) CONSTRAINT PK_EmailOutbox PRIMARY KEY,
    [Type]            varchar(20)    NOT NULL,
    OrderId           int            NOT NULL,
    RecipientEmail    nvarchar(256)  NOT NULL,
    LanguageCode      char(2)        NOT NULL,
    Status            varchar(10)    NOT NULL CONSTRAINT DF_EmailOutbox_Status DEFAULT 'Pending',
    AttemptCount      int            NOT NULL CONSTRAINT DF_EmailOutbox_AttemptCount DEFAULT 0,
    NextAttemptAtUtc  datetime2(3)   NOT NULL CONSTRAINT DF_EmailOutbox_NextAttemptAtUtc DEFAULT SYSUTCDATETIME(),
    CreatedAtUtc      datetime2(3)   NOT NULL CONSTRAINT DF_EmailOutbox_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    SentAtUtc         datetime2(3)   NULL,
    LastError         nvarchar(500)  NULL,
    /* One message per order event. */
    CONSTRAINT UQ_EmailOutbox_Order_Type UNIQUE (OrderId, [Type]),
    CONSTRAINT FK_EmailOutbox_Orders_OrderId FOREIGN KEY (OrderId) REFERENCES dbo.Orders (Id),
    CONSTRAINT CK_EmailOutbox_Type CHECK ([Type] IN ('OrderConfirmed', 'OrderShipped', 'OrderDelivered', 'OrderCancelled')),
    CONSTRAINT CK_EmailOutbox_Status CHECK (Status IN ('Pending', 'Sent', 'Failed')),
    CONSTRAINT CK_EmailOutbox_Language CHECK (LanguageCode IN ('en', 'ar', 'he'))
);
CREATE INDEX IX_EmailOutbox_Pending ON dbo.EmailOutbox (NextAttemptAtUtc) WHERE Status = 'Pending';

CREATE TABLE dbo.StoreSettings (
    Id                     tinyint        NOT NULL CONSTRAINT PK_StoreSettings PRIMARY KEY,
    StoreName              nvarchar(100)  NOT NULL,
    ContactEmail           nvarchar(256)  NOT NULL,
    ContactPhone           nvarchar(30)   NOT NULL,
    [Address]              nvarchar(300)  NOT NULL,
    LowStockThreshold      int            NOT NULL CONSTRAINT DF_StoreSettings_LowStockThreshold DEFAULT 5,
    DeliveryFee            decimal(18,2)  NOT NULL,
    FreeDeliveryThreshold  decimal(18,2)  NULL,
    TaxRate                decimal(5,2)   NOT NULL CONSTRAINT DF_StoreSettings_TaxRate DEFAULT 18,
    NotifyOrderConfirmed   bit            NOT NULL CONSTRAINT DF_StoreSettings_NotifyOrderConfirmed DEFAULT 1,
    NotifyOrderShipped     bit            NOT NULL CONSTRAINT DF_StoreSettings_NotifyOrderShipped DEFAULT 1,
    NotifyOrderDelivered   bit            NOT NULL CONSTRAINT DF_StoreSettings_NotifyOrderDelivered DEFAULT 1,
    NotifyOrderCancelled   bit            NOT NULL CONSTRAINT DF_StoreSettings_NotifyOrderCancelled DEFAULT 1,
    UpdatedAtUtc           datetime2(3)   NOT NULL CONSTRAINT DF_StoreSettings_UpdatedAtUtc DEFAULT SYSUTCDATETIME(),
    RowVersion             rowversion     NOT NULL,
    CONSTRAINT CK_StoreSettings_SingleRow CHECK (Id = 1),
    CONSTRAINT CK_StoreSettings_Threshold CHECK (LowStockThreshold >= 0),
    CONSTRAINT CK_StoreSettings_Delivery CHECK (DeliveryFee >= 0 AND (FreeDeliveryThreshold IS NULL OR FreeDeliveryThreshold >= 0)),
    CONSTRAINT CK_StoreSettings_TaxRate CHECK (TaxRate >= 0 AND TaxRate <= 100)
);

CREATE TABLE dbo.AuditLogEntries (
    Id             bigint            NOT NULL IDENTITY(1,1) CONSTRAINT PK_AuditLogEntries PRIMARY KEY,
    ActorType      varchar(10)       NOT NULL,
    ActorUserId    uniqueidentifier  NULL,
    [Action]       varchar(48)       NOT NULL,
    TargetType     varchar(32)       NOT NULL,
    TargetId       varchar(64)       NOT NULL,
    DetailsJson    nvarchar(2000)    NULL,
    CorrelationId  varchar(64)       NULL,
    CreatedAtUtc   datetime2(3)      NOT NULL CONSTRAINT DF_AuditLogEntries_CreatedAtUtc DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_AuditLogEntries_AspNetUsers_ActorUserId FOREIGN KEY (ActorUserId) REFERENCES dbo.AspNetUsers (Id),
    CONSTRAINT CK_AuditLogEntries_Actor CHECK (ActorType IN ('Admin', 'Customer', 'System', 'Anonymous')),
    CONSTRAINT CK_AuditLogEntries_Json CHECK (DetailsJson IS NULL OR ISJSON(DetailsJson) = 1)
);
CREATE INDEX IX_AuditLogEntries_CreatedAt ON dbo.AuditLogEntries (CreatedAtUtc DESC);
CREATE INDEX IX_AuditLogEntries_Target ON dbo.AuditLogEntries (TargetType, TargetId);
GO
