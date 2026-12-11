# Data Dictionary

Generated from [schema.sql](schema.sql) by [tools/make-data-dictionary.py](tools/make-data-dictionary.py). Edit those, not this file.

38 tables: 7 from ASP.NET Core Identity and 31 application tables.

**Sensitivity:** `Secret` credential material, never returned or logged. `Personal` identifies a person; returned only to its owner or an Admin, redacted from logs. `Internal` Admin or server only. Blank: may be public.

Defaults, keys, foreign keys (with delete behaviour), checks and indexes are listed under each table.

## Identity (ASP.NET Core Identity)

### AspNetUsers

Accounts of both roles, with application columns (name, language, active flag).

- **Deletion:** Never deleted; deactivated.
- **Concurrency:** Identity `ConcurrencyStamp`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | uniqueidentifier | no |  |  | Primary key. |
| `UserName` | nvarchar(256) | yes |  | Personal |  |
| `NormalizedUserName` | nvarchar(256) | yes |  | Personal |  |
| `Email` | nvarchar(256) | yes |  | Personal |  |
| `NormalizedEmail` | nvarchar(256) | yes |  | Personal |  |
| `EmailConfirmed` | bit | no |  |  |  |
| `PasswordHash` | nvarchar(max) | yes |  | Secret |  |
| `SecurityStamp` | nvarchar(max) | yes |  | Secret |  |
| `ConcurrencyStamp` | nvarchar(max) | yes |  | Internal |  |
| `PhoneNumber` | nvarchar(30) | yes |  | Personal |  |
| `PhoneNumberConfirmed` | bit | no |  |  |  |
| `TwoFactorEnabled` | bit | no |  |  |  |
| `LockoutEnd` | datetimeoffset(7) | yes |  |  |  |
| `LockoutEnabled` | bit | no |  |  |  |
| `AccessFailedCount` | int | no |  |  |  |
| `FullName` | nvarchar(100) | no |  | Personal |  |
| `PreferredLanguage` | char(2) | no | 'en' |  |  |
| `IsActive` | bit | no | 1 |  | Checked on every authenticated request. |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `DeactivatedAtUtc` | datetime2(3) | yes |  |  |  |

**Checks:**

- `CK_AspNetUsers_PreferredLanguage`: `PreferredLanguage IN ('en', 'ar', 'he')`

**Indexes:**

- `UserNameIndex` unique (NormalizedUserName), where `NormalizedUserName IS NOT NULL`
- `EmailIndex` unique (NormalizedEmail), where `NormalizedEmail IS NOT NULL`
- `IX_AspNetUsers_CreatedAtUtc` (CreatedAtUtc DESC)

### AspNetRoles

The two roles: Admin, Customer.

- **Deletion:** Seeded; never deleted.
- **Concurrency:** Identity `ConcurrencyStamp`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | uniqueidentifier | no |  |  | Primary key. |
| `Name` | nvarchar(256) | yes |  |  |  |
| `NormalizedName` | nvarchar(256) | yes |  |  |  |
| `ConcurrencyStamp` | nvarchar(max) | yes |  |  |  |

**Indexes:**

- `RoleNameIndex` unique (NormalizedName), where `NormalizedName IS NOT NULL`

### AspNetUserRoles

Which role a user has. Exactly one.

- **Deletion:** Cascades with the user or role.
- **Concurrency:** Unique index on `UserId`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `UserId` | uniqueidentifier | no |  |  | Primary key. |
| `RoleId` | uniqueidentifier | no |  |  | Primary key. |

**Primary key:** (UserId, RoleId)

**Foreign keys:**

- (UserId) → `AspNetUsers` (Id), on delete: cascade
- (RoleId) → `AspNetRoles` (Id), on delete: cascade

**Indexes:**

- `IX_AspNetUserRoles_RoleId` (RoleId)
- `UX_AspNetUserRoles_OneRolePerUser` unique (UserId)

### AspNetUserClaims

Identity default. Not used by the application.

- **Deletion:** Cascade.
- **Concurrency:** -

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `UserId` | uniqueidentifier | no |  |  |  |
| `ClaimType` | nvarchar(max) | yes |  |  |  |
| `ClaimValue` | nvarchar(max) | yes |  |  |  |

**Foreign keys:**

- (UserId) → `AspNetUsers` (Id), on delete: cascade

**Indexes:**

- `IX_AspNetUserClaims_UserId` (UserId)

### AspNetUserLogins

Identity default for external logins. Not used.

- **Deletion:** Cascade.
- **Concurrency:** -

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `LoginProvider` | nvarchar(450) | no |  |  | Primary key. |
| `ProviderKey` | nvarchar(450) | no |  |  | Primary key. |
| `ProviderDisplayName` | nvarchar(max) | yes |  |  |  |
| `UserId` | uniqueidentifier | no |  |  |  |

**Primary key:** (LoginProvider, ProviderKey)

**Foreign keys:**

- (UserId) → `AspNetUsers` (Id), on delete: cascade

**Indexes:**

- `IX_AspNetUserLogins_UserId` (UserId)

### AspNetUserTokens

Identity default token store. Not used for reset or refresh tokens.

- **Deletion:** Cascade.
- **Concurrency:** -

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `UserId` | uniqueidentifier | no |  |  | Primary key. |
| `LoginProvider` | nvarchar(450) | no |  |  | Primary key. |
| `Name` | nvarchar(450) | no |  |  | Primary key. |
| `Value` | nvarchar(max) | yes |  | Secret |  |

**Primary key:** (UserId, LoginProvider, Name)

**Foreign keys:**

- (UserId) → `AspNetUsers` (Id), on delete: cascade

### AspNetRoleClaims

Identity default. Not used.

- **Deletion:** Cascade.
- **Concurrency:** -

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `RoleId` | uniqueidentifier | no |  |  |  |
| `ClaimType` | nvarchar(max) | yes |  |  |  |
| `ClaimValue` | nvarchar(max) | yes |  |  |  |

**Foreign keys:**

- (RoleId) → `AspNetRoles` (Id), on delete: cascade

**Indexes:**

- `IX_AspNetRoleClaims_RoleId` (RoleId)

## Sessions and addresses

### AuthSessions

One signed-in browser. Revoking it ends its access and refresh tokens.

- **Deletion:** Purged 30 days after absolute expiry.
- **Concurrency:** Conditional update on `RevokedAtUtc`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | uniqueidentifier | no |  |  | Primary key. |
| `UserId` | uniqueidentifier | no |  |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `LastUsedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `AbsoluteExpiresAtUtc` | datetime2(3) | no |  |  |  |
| `RevokedAtUtc` | datetime2(3) | yes |  |  |  |
| `RevokedReason` | varchar(24) | yes |  |  |  |
| `UserAgent` | nvarchar(256) | yes |  | Personal |  |

**Foreign keys:**

- (UserId) → `AspNetUsers` (Id), on delete: no action

**Checks:**

- `CK_AuthSessions_Revocation`: `(RevokedAtUtc IS NULL AND RevokedReason IS NULL) OR (RevokedAtUtc IS NOT NULL AND RevokedReason IS NOT NULL)`
- `CK_AuthSessions_RevokedReason`: `RevokedReason IN ('Logout', 'TokenReuse', 'PasswordChanged', 'PasswordReset', 'Deactivated')`

**Indexes:**

- `IX_AuthSessions_UserId_Active` (UserId), where `RevokedAtUtc IS NULL`
- `IX_AuthSessions_AbsoluteExpiresAtUtc` (AbsoluteExpiresAtUtc)

### RefreshTokens

Rotation chain of a session. Only SHA-256 hashes are stored.

- **Deletion:** Cascades with its session.
- **Concurrency:** Conditional update on `ConsumedAtUtc`; one unconsumed token per session.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | bigint identity | no |  |  | Primary key. |
| `SessionId` | uniqueidentifier | no |  |  |  |
| `TokenHash` | binary(32) | no |  | Secret |  |
| `IssuedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `ExpiresAtUtc` | datetime2(3) | no |  |  |  |
| `ConsumedAtUtc` | datetime2(3) | yes |  |  |  |

**Unique:** `UQ_RefreshTokens_TokenHash` (TokenHash)

**Foreign keys:**

- (SessionId) → `AuthSessions` (Id), on delete: cascade

**Checks:**

- `CK_RefreshTokens_Expiry`: `ExpiresAtUtc > IssuedAtUtc`

**Indexes:**

- `IX_RefreshTokens_SessionId` (SessionId)
- `UX_RefreshTokens_OneUnconsumed` unique (SessionId), where `ConsumedAtUtc IS NULL`

### CustomerAddresses

A customer's address book. Orders copy the address, so editing is safe.

- **Deletion:** Hard delete by the owner.
- **Concurrency:** Filtered unique index: one default.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `UserId` | uniqueidentifier | no |  |  |  |
| `Label` | nvarchar(40) | no |  | Personal |  |
| `RecipientName` | nvarchar(100) | no |  | Personal |  |
| `Phone` | nvarchar(30) | no |  | Personal |  |
| `City` | nvarchar(80) | no |  | Personal |  |
| `Street` | nvarchar(120) | no |  | Personal |  |
| `Building` | nvarchar(40) | no |  | Personal |  |
| `PostalCode` | nvarchar(20) | yes |  | Personal |  |
| `Notes` | nvarchar(300) | yes |  | Personal |  |
| `IsDefault` | bit | no | 0 |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `UpdatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |

**Foreign keys:**

- (UserId) → `AspNetUsers` (Id), on delete: no action

**Indexes:**

- `IX_CustomerAddresses_UserId` (UserId)
- `UX_CustomerAddresses_OneDefault` unique (UserId), where `IsDefault = 1`

## Catalog

### Categories

Main categories and subcategories (exactly two levels, enforced by a composite foreign key).

- **Deletion:** Delete blocked while it has products or children.
- **Concurrency:** `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `ParentId` | int | yes |  |  |  |
| `Level` | tinyint | no |  |  |  |
| `ParentLevel` | computed, persisted | yes |  |  | Computed; makes a third level impossible. |
| `Slug` | varchar(120) | no |  |  |  |
| `SortOrder` | int | no | 0 |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Unique:** `UQ_Categories_Id_Level` (Id, Level); `UQ_Categories_Slug` (Slug)

**Foreign keys:**

- (ParentId, ParentLevel) → `Categories` (Id, Level), on delete: no action

**Checks:**

- `CK_Categories_Level`: `([Level] = 1 AND ParentId IS NULL) OR ([Level] = 2 AND ParentId IS NOT NULL)`

**Indexes:**

- `IX_Categories_ParentId` (ParentId)

### CategoryTranslations

Category name per language. English required.

- **Deletion:** Cascade.
- **Concurrency:** Via parent `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `CategoryId` | int | no |  |  | Primary key. |
| `LanguageCode` | char(2) | no |  |  | Primary key. |
| `Name` | nvarchar(100) | no |  |  |  |

**Primary key:** (CategoryId, LanguageCode)

**Foreign keys:**

- (CategoryId) → `Categories` (Id), on delete: cascade

**Checks:**

- `CK_CategoryTranslations_Language`: `LanguageCode IN ('en', 'ar', 'he')`
- `CK_CategoryTranslations_Name`: `LEN(Name) > 0`

### Brands

Brand names (not translated).

- **Deletion:** Delete blocked while in use.
- **Concurrency:** `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `Name` | nvarchar(100) | no |  |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Unique:** `UQ_Brands_Name` (Name)

**Checks:**

- `CK_Brands_Name`: `LEN(Name) > 0`

### Products

Product header and publication status.

- **Deletion:** Never deleted; archived.
- **Concurrency:** `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `CategoryId` | int | no |  |  |  |
| `BrandId` | int | yes |  |  |  |
| `Slug` | varchar(160) | no |  |  |  |
| `Status` | varchar(12) | no | 'Draft' |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `UpdatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `PublishedAtUtc` | datetime2(3) | yes |  |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Unique:** `UQ_Products_Slug` (Slug)

**Foreign keys:**

- (CategoryId) → `Categories` (Id), on delete: no action
- (BrandId) → `Brands` (Id), on delete: no action

**Checks:**

- `CK_Products_Status`: `Status IN ('Draft', 'Published', 'Archived')`
- `CK_Products_PublishedAt`: `Status <> 'Published' OR PublishedAtUtc IS NOT NULL`

**Indexes:**

- `IX_Products_Status_PublishedAt` (Status, PublishedAtUtc DESC), include (CategoryId, BrandId, Slug)
- `IX_Products_CategoryId` (CategoryId)
- `IX_Products_BrandId` (BrandId)

### ProductTranslations

Name and description per language. English required.

- **Deletion:** Cascade.
- **Concurrency:** Via product `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `ProductId` | int | no |  |  | Primary key. |
| `LanguageCode` | char(2) | no |  |  | Primary key. |
| `Name` | nvarchar(150) | no |  |  |  |
| `Description` | nvarchar(4000) | yes |  |  |  |

**Primary key:** (ProductId, LanguageCode)

**Foreign keys:**

- (ProductId) → `Products` (Id), on delete: cascade

**Checks:**

- `CK_ProductTranslations_Language`: `LanguageCode IN ('en', 'ar', 'he')`
- `CK_ProductTranslations_Name`: `LEN(Name) > 0`

**Indexes:**

- `IX_ProductTranslations_Language_Name` (LanguageCode, Name)

### ProductOptions

Up to two options of a product, such as colour and size.

- **Deletion:** Removable only while no variant uses its values.
- **Concurrency:** Via product `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `ProductId` | int | no |  |  |  |
| `Position` | tinyint | no |  |  |  |

**Unique:** `UQ_ProductOptions_Product_Position` (ProductId, Position); `UQ_ProductOptions_Product_Id` (ProductId, Id)

**Foreign keys:**

- (ProductId) → `Products` (Id), on delete: no action

**Checks:**

- `CK_ProductOptions_Position`: `Position IN (1, 2)`

### ProductOptionTranslations

Option name per language.

- **Deletion:** Cascade.
- **Concurrency:** Via product `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `OptionId` | int | no |  |  | Primary key. |
| `LanguageCode` | char(2) | no |  |  | Primary key. |
| `Name` | nvarchar(50) | no |  |  |  |

**Primary key:** (OptionId, LanguageCode)

**Foreign keys:**

- (OptionId) → `ProductOptions` (Id), on delete: cascade

**Checks:**

- `CK_ProductOptionTranslations_Language`: `LanguageCode IN ('en', 'ar', 'he')`

### ProductOptionValues

Values of an option, with an optional colour swatch.

- **Deletion:** Removable only while unused.
- **Concurrency:** Via product `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `ProductId` | int | no |  |  |  |
| `OptionId` | int | no |  |  |  |
| `SortOrder` | int | no | 0 |  |  |
| `SwatchHex` | char(7) | yes |  |  |  |

**Unique:** `UQ_ProductOptionValues_Product_Id` (ProductId, Id)

**Foreign keys:**

- (ProductId, OptionId) → `ProductOptions` (ProductId, Id), on delete: no action

**Checks:**

- `CK_ProductOptionValues_SwatchHex`: `SwatchHex IS NULL OR SwatchHex LIKE '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'`

**Indexes:**

- `IX_ProductOptionValues_OptionId` (OptionId)

### ProductOptionValueTranslations

Value name per language.

- **Deletion:** Cascade.
- **Concurrency:** Via product `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `OptionValueId` | int | no |  |  | Primary key. |
| `LanguageCode` | char(2) | no |  |  | Primary key. |
| `Name` | nvarchar(50) | no |  |  |  |

**Primary key:** (OptionValueId, LanguageCode)

**Foreign keys:**

- (OptionValueId) → `ProductOptionValues` (Id), on delete: cascade

**Checks:**

- `CK_ProductOptionValueTranslations_Language`: `LanguageCode IN ('en', 'ar', 'he')`

### ProductVariants

The sellable unit: SKU and price.

- **Deletion:** Never deleted; deactivated.
- **Concurrency:** `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `ProductId` | int | no |  |  |  |
| `Sku` | nvarchar(64) | no |  |  | Case-insensitive collation. |
| `Option1ValueId` | int | yes |  |  |  |
| `Option2ValueId` | int | yes |  |  |  |
| `Price` | decimal(18,2) | no |  |  |  |
| `IsActive` | bit | no | 1 |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Unique:** `UQ_ProductVariants_Sku` (Sku); `UQ_ProductVariants_Combination` (ProductId, Option1ValueId, Option2ValueId)

**Foreign keys:**

- (ProductId) → `Products` (Id), on delete: no action
- (ProductId, Option1ValueId) → `ProductOptionValues` (ProductId, Id), on delete: no action
- (ProductId, Option2ValueId) → `ProductOptionValues` (ProductId, Id), on delete: no action

**Checks:**

- `CK_ProductVariants_Price`: `Price > 0`
- `CK_ProductVariants_Options`: `Option2ValueId IS NULL OR Option1ValueId IS NOT NULL`
- `CK_ProductVariants_Sku`: `LEN(Sku) > 0`

### ProductImages

Uploaded images, re-encoded to WebP. Files live outside the database.

- **Deletion:** Row deleted by Admin; the file is kept if any order line refers to it.
- **Concurrency:** Filtered unique index: one primary.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `ProductId` | int | no |  |  |  |
| `OptionValueId` | int | yes |  |  |  |
| `StorageKey` | varchar(100) | no |  |  | Server-generated file name; never from the upload. |
| `ContentType` | varchar(32) | no |  |  |  |
| `SizeBytes` | int | no |  |  |  |
| `Width` | int | no |  |  |  |
| `Height` | int | no |  |  |  |
| `IsPrimary` | bit | no | 0 |  |  |
| `SortOrder` | int | no | 0 |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |

**Unique:** `UQ_ProductImages_StorageKey` (StorageKey)

**Foreign keys:**

- (ProductId) → `Products` (Id), on delete: no action
- (ProductId, OptionValueId) → `ProductOptionValues` (ProductId, Id), on delete: no action

**Checks:**

- `CK_ProductImages_ContentType`: `ContentType IN ('image/webp')`
- `CK_ProductImages_Size`: `SizeBytes > 0 AND Width > 0 AND Height > 0`

**Indexes:**

- `IX_ProductImages_ProductId_SortOrder` (ProductId, SortOrder)
- `UX_ProductImages_OnePrimary` unique (ProductId), where `IsPrimary = 1`

### ProductImageTranslations

Alternative text per language.

- **Deletion:** Cascade.
- **Concurrency:** -

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `ImageId` | int | no |  |  | Primary key. |
| `LanguageCode` | char(2) | no |  |  | Primary key. |
| `AltText` | nvarchar(200) | no |  |  |  |

**Primary key:** (ImageId, LanguageCode)

**Foreign keys:**

- (ImageId) → `ProductImages` (Id), on delete: cascade

**Checks:**

- `CK_ProductImageTranslations_Language`: `LanguageCode IN ('en', 'ar', 'he')`

## Carts and coupons

### Carts

One cart per signed-in customer. Guest carts stay in the browser.

- **Deletion:** Kept; emptied at checkout.
- **Concurrency:** Update lock on the row; `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `CustomerId` | uniqueidentifier | no |  |  |  |
| `LastMergeKey` | uniqueidentifier | yes |  |  | Makes the guest-cart merge run once. |
| `UpdatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Unique:** `UQ_Carts_CustomerId` (CustomerId)

**Foreign keys:**

- (CustomerId) → `AspNetUsers` (Id), on delete: no action

### CartItems

One line per variant, with the price the customer last saw.

- **Deletion:** Cascade; removed at checkout.
- **Concurrency:** Under the cart lock.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `CartId` | int | no |  |  | Primary key. |
| `VariantId` | int | no |  |  | Primary key. |
| `Quantity` | int | no |  |  |  |
| `UnitPriceSeen` | decimal(18,2) | no |  |  |  |
| `AddedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |

**Primary key:** (CartId, VariantId)

**Foreign keys:**

- (CartId) → `Carts` (Id), on delete: cascade
- (VariantId) → `ProductVariants` (Id), on delete: no action

**Checks:**

- `CK_CartItems_Quantity`: `Quantity BETWEEN 1 AND 999`
- `CK_CartItems_UnitPriceSeen`: `UnitPriceSeen > 0`

**Indexes:**

- `IX_CartItems_VariantId` (VariantId)

### Coupons

Percentage or fixed-amount coupons with a redemption counter.

- **Deletion:** Never deleted; deactivated.
- **Concurrency:** Conditional update of `RedeemedCount`; `RowVersion` for edits.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  | Internal | Primary key. |
| `Code` | nvarchar(32) | no |  | Internal |  |
| `Type` | varchar(10) | no |  | Internal |  |
| `Value` | decimal(18,2) | no |  | Internal |  |
| `MinSubtotal` | decimal(18,2) | yes |  | Internal |  |
| `UsageLimit` | int | yes |  | Internal |  |
| `RedeemedCount` | int | no | 0 | Internal |  |
| `StartsAtUtc` | datetime2(3) | no |  | Internal |  |
| `EndsAtUtc` | datetime2(3) | no |  | Internal |  |
| `IsActive` | bit | no | 1 | Internal |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |
| `RowVersion` | rowversion | no |  | Internal |  |

**Unique:** `UQ_Coupons_Code` (Code)

**Checks:**

- `CK_Coupons_Type`: `[Type] IN ('Percent', 'Fixed')`
- `CK_Coupons_Value`: `([Type] = 'Percent' AND [Value] BETWEEN 1 AND 100) OR ([Type] = 'Fixed' AND [Value] > 0)`
- `CK_Coupons_MinSubtotal`: `MinSubtotal IS NULL OR MinSubtotal >= 0`
- `CK_Coupons_UsageLimit`: `UsageLimit IS NULL OR UsageLimit > 0`
- `CK_Coupons_RedeemedCount`: `RedeemedCount >= 0 AND (UsageLimit IS NULL OR RedeemedCount <= UsageLimit)`
- `CK_Coupons_Period`: `EndsAtUtc > StartsAtUtc`

## Orders

### Orders

Order header with immutable money, address, customer and seller snapshots.

- **Deletion:** Never deleted.
- **Concurrency:** Update lock for every change; `RowVersion` exposed to Admin.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `OrderNumber` | varchar(20) | no |  |  | `TS-` + sequence. The public identifier. |
| `CustomerId` | uniqueidentifier | no |  |  |  |
| `Status` | varchar(16) | no |  |  |  |
| `PaymentStatus` | varchar(16) | no |  |  |  |
| `PaymentMethod` | varchar(16) | no |  |  |  |
| `LanguageCode` | char(2) | no |  |  |  |
| `IdempotencyKey` | uniqueidentifier | no |  |  | Client-generated per checkout attempt. |
| `RequestHash` | binary(32) | no |  |  | SHA-256 of the request; a reused key with a different body is rejected. |
| `Subtotal` | decimal(18,2) | no |  |  |  |
| `DiscountAmount` | decimal(18,2) | no |  |  |  |
| `DeliveryFee` | decimal(18,2) | no |  |  |  |
| `GrandTotal` | decimal(18,2) | no |  |  |  |
| `TaxRate` | decimal(5,2) | no |  |  |  |
| `TaxAmount` | decimal(18,2) | no |  |  |  |
| `Currency` | char(3) | no | 'ILS' |  |  |
| `CouponCode` | nvarchar(32) | yes |  |  |  |
| `ShipRecipientName` | nvarchar(100) | no |  | Personal |  |
| `ShipPhone` | nvarchar(30) | no |  | Personal |  |
| `ShipCity` | nvarchar(80) | no |  | Personal |  |
| `ShipStreet` | nvarchar(120) | no |  | Personal |  |
| `ShipBuilding` | nvarchar(40) | no |  | Personal |  |
| `ShipPostalCode` | nvarchar(20) | yes |  | Personal |  |
| `ShipNotes` | nvarchar(300) | yes |  | Personal |  |
| `CustomerName` | nvarchar(100) | no |  | Personal |  |
| `CustomerEmail` | nvarchar(256) | no |  | Personal |  |
| `SellerName` | nvarchar(100) | no |  |  |  |
| `SellerEmail` | nvarchar(256) | no |  |  |  |
| `SellerPhone` | nvarchar(30) | no |  |  |  |
| `SellerAddress` | nvarchar(300) | no |  |  |  |
| `PlacedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `PaymentExpiresAtUtc` | datetime2(3) | yes |  |  | Placement time + 30 minutes for electronic orders. |
| `PaidAtUtc` | datetime2(3) | yes |  |  |  |
| `StockRestoredAtUtc` | datetime2(3) | yes |  |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Unique:** `UQ_Orders_OrderNumber` (OrderNumber); `UQ_Orders_Customer_IdempotencyKey` (CustomerId, IdempotencyKey)

**Foreign keys:**

- (CustomerId) → `AspNetUsers` (Id), on delete: no action

**Checks:**

- `CK_Orders_Status`: `Status IN ('PendingPayment', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'DeliveryFailed', 'Cancelled')`
- `CK_Orders_PaymentStatus`: `PaymentStatus IN ('Pending', 'Paid', 'Voided', 'RefundRequired', 'Refunded')`
- `CK_Orders_PaymentMethod`: `PaymentMethod IN ('CashOnDelivery', 'Electronic')`
- `CK_Orders_Language`: `LanguageCode IN ('en', 'ar', 'he')`
- `CK_Orders_Currency`: `Currency = 'ILS'`
- `CK_Orders_Amounts`: `Subtotal > 0 AND DiscountAmount >= 0 AND DiscountAmount <= Subtotal AND DeliveryFee >= 0`
- `CK_Orders_GrandTotal`: `GrandTotal = Subtotal - DiscountAmount + DeliveryFee`
- `CK_Orders_Tax`: `TaxRate >= 0 AND TaxRate <= 100 AND TaxAmount >= 0 AND TaxAmount <= GrandTotal`
- `CK_Orders_StatusCombination`: `(Status = 'PendingPayment' AND PaymentStatus = 'Pending' AND PaymentMethod = 'Electronic' AND GrandTotal > 0) OR (Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus IN ('Pending', 'Paid')) OR (Status = 'Delivered' AND PaymentStatus = 'Paid') OR (Status IN ('Cancelled', 'DeliveryFailed') AND PaymentStatus IN ('Voided', 'RefundRequired', 'Refunded'))`
- `CK_Orders_ElectronicIsPaid`: `NOT (PaymentMethod = 'Electronic' AND Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus <> 'Paid')`
- `CK_Orders_CodPaidOnDelivery`: `NOT (PaymentMethod = 'CashOnDelivery' AND Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus = 'Paid' AND GrandTotal > 0)`
- `CK_Orders_ZeroTotal`: `GrandTotal > 0 OR PaymentStatus IN ('Paid', 'Voided')`
- `CK_Orders_PaidHasTime`: `PaymentStatus <> 'Paid' OR PaidAtUtc IS NOT NULL`
- `CK_Orders_PendingHasDeadline`: `Status <> 'PendingPayment' OR PaymentExpiresAtUtc IS NOT NULL`
- `CK_Orders_StockRestored`: `(Status = 'Cancelled' AND StockRestoredAtUtc IS NOT NULL) OR (Status <> 'Cancelled' AND StockRestoredAtUtc IS NULL)`

**Indexes:**

- `IX_Orders_CustomerId_PlacedAt` (CustomerId, PlacedAtUtc DESC)
- `IX_Orders_PlacedAt` (PlacedAtUtc DESC)
- `IX_Orders_Status_PlacedAt` (Status, PlacedAtUtc DESC)
- `IX_Orders_PendingExpiry` (PaymentExpiresAtUtc), where `Status = 'PendingPayment'`
- `IX_Orders_PaymentStatus_PlacedAt` (PaymentStatus, PlacedAtUtc DESC)
- `IX_Orders_Collected` (PaidAtUtc), include (GrandTotal, PaymentMethod), where `PaidAtUtc IS NOT NULL`
- `IX_Orders_PaidStatus` (Status), where `PaymentStatus = 'Paid'`

### OrderItems

Immutable line snapshots, including translated names.

- **Deletion:** Never deleted.
- **Concurrency:** Immutable.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `OrderId` | int | no |  |  |  |
| `VariantId` | int | no |  |  |  |
| `ProductId` | int | no |  |  |  |
| `Sku` | nvarchar(64) | no |  |  |  |
| `ProductNameEn` | nvarchar(150) | no |  |  |  |
| `ProductNameAr` | nvarchar(150) | yes |  |  |  |
| `ProductNameHe` | nvarchar(150) | yes |  |  |  |
| `OptionsEn` | nvarchar(120) | yes |  |  |  |
| `OptionsAr` | nvarchar(120) | yes |  |  |  |
| `OptionsHe` | nvarchar(120) | yes |  |  |  |
| `ImageStorageKey` | varchar(100) | yes |  |  |  |
| `UnitPrice` | decimal(18,2) | no |  |  |  |
| `Quantity` | int | no |  |  |  |
| `LineTotal` | decimal(18,2) | no |  |  | `UnitPrice` x `Quantity`. |

**Unique:** `UQ_OrderItems_Order_Variant` (OrderId, VariantId)

**Foreign keys:**

- (OrderId) → `Orders` (Id), on delete: no action
- (VariantId) → `ProductVariants` (Id), on delete: no action
- (ProductId) → `Products` (Id), on delete: no action

**Checks:**

- `CK_OrderItems_Quantity`: `Quantity BETWEEN 1 AND 999`
- `CK_OrderItems_UnitPrice`: `UnitPrice > 0`
- `CK_OrderItems_LineTotal`: `LineTotal = UnitPrice * Quantity`

**Indexes:**

- `IX_OrderItems_VariantId` (VariantId)
- `IX_OrderItems_ProductId` (ProductId), include (OrderId, Quantity)

### OrderStatusHistory

Append-only record of status changes, who made them and why.

- **Deletion:** Never deleted.
- **Concurrency:** Append only.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | bigint identity | no |  | Internal | Primary key. |
| `OrderId` | int | no |  | Internal |  |
| `FromStatus` | varchar(16) | yes |  | Internal |  |
| `ToStatus` | varchar(16) | no |  | Internal |  |
| `PaymentStatusAfter` | varchar(16) | no |  | Internal |  |
| `ActorType` | varchar(10) | no |  | Internal |  |
| `ActorUserId` | uniqueidentifier | yes |  | Internal |  |
| `Reason` | nvarchar(500) | yes |  | Internal |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |

**Foreign keys:**

- (OrderId) → `Orders` (Id), on delete: no action
- (ActorUserId) → `AspNetUsers` (Id), on delete: no action

**Checks:**

- `CK_OrderStatusHistory_Actor`: `(ActorType = 'System' AND ActorUserId IS NULL) OR (ActorType IN ('Customer', 'Admin') AND ActorUserId IS NOT NULL)`
- `CK_OrderStatusHistory_FailureReason`: `ToStatus <> 'DeliveryFailed' OR (Reason IS NOT NULL AND LEN(Reason) > 0)`

**Indexes:**

- `IX_OrderStatusHistory_OrderId` (OrderId, CreatedAtUtc)

### Invoices

Number and dates of the demonstration invoice. Content comes from the order snapshot.

- **Deletion:** Never deleted; marked cancelled.
- **Concurrency:** Unique `OrderId`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  |  | Primary key. |
| `OrderId` | int | no |  |  |  |
| `InvoiceNumber` | varchar(20) | no |  |  |  |
| `IssuedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `CancelledAtUtc` | datetime2(3) | yes |  |  |  |

**Unique:** `UQ_Invoices_OrderId` (OrderId); `UQ_Invoices_InvoiceNumber` (InvoiceNumber)

**Foreign keys:**

- (OrderId) → `Orders` (Id), on delete: no action

### CouponRedemptions

Which order used which coupon, and whether the use was released.

- **Deletion:** Never deleted.
- **Concurrency:** Conditional update on `ReleasedAtUtc`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  | Internal | Primary key. |
| `CouponId` | int | no |  | Internal |  |
| `OrderId` | int | no |  | Internal |  |
| `DiscountAmount` | decimal(18,2) | no |  | Internal |  |
| `RedeemedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |
| `ReleasedAtUtc` | datetime2(3) | yes |  | Internal |  |

**Unique:** `UQ_CouponRedemptions_OrderId` (OrderId)

**Foreign keys:**

- (CouponId) → `Coupons` (Id), on delete: no action
- (OrderId) → `Orders` (Id), on delete: no action

**Checks:**

- `CK_CouponRedemptions_Discount`: `DiscountAmount >= 0`

**Indexes:**

- `IX_CouponRedemptions_CouponId` (CouponId)

## Inventory

### InventoryItems

Quantity available to sell, per variant.

- **Deletion:** Never deleted.
- **Concurrency:** Conditional update (`Quantity >= @n`); `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `VariantId` | int | no |  | Internal | Primary key. |
| `Quantity` | int | no | 0 | Internal | Available to sell. |
| `UpdatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |
| `RowVersion` | rowversion | no |  | Internal |  |

**Foreign keys:**

- (VariantId) → `ProductVariants` (Id), on delete: no action

**Checks:**

- `CK_InventoryItems_Quantity`: `Quantity >= 0`

**Indexes:**

- `IX_InventoryItems_Quantity` (Quantity)

### StockMovements

Append-only history of every quantity change.

- **Deletion:** Never deleted.
- **Concurrency:** Unique per order line and type; unique client request id.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | bigint identity | no |  | Internal | Primary key. |
| `VariantId` | int | no |  | Internal |  |
| `Type` | varchar(16) | no |  | Internal |  |
| `QuantityChange` | int | no |  | Internal |  |
| `QuantityAfter` | int | no |  | Internal |  |
| `OrderId` | int | yes |  | Internal |  |
| `ActorUserId` | uniqueidentifier | yes |  | Internal |  |
| `Note` | nvarchar(500) | yes |  | Internal |  |
| `ClientRequestId` | uniqueidentifier | yes |  | Internal |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |

**Foreign keys:**

- (VariantId) → `ProductVariants` (Id), on delete: no action
- (OrderId) → `Orders` (Id), on delete: no action
- (ActorUserId) → `AspNetUsers` (Id), on delete: no action

**Checks:**

- `CK_StockMovements_Type`: `[Type] IN ('Initial', 'Adjustment', 'OrderPlaced', 'OrderCancelled')`
- `CK_StockMovements_Change`: `QuantityChange <> 0 AND QuantityAfter >= 0`
- `CK_StockMovements_Sign`: `([Type] = 'OrderPlaced' AND QuantityChange < 0) OR ([Type] IN ('Initial', 'OrderCancelled') AND QuantityChange > 0) OR [Type] = 'Adjustment'`
- `CK_StockMovements_OrderLink`: `[Type] NOT IN ('OrderPlaced', 'OrderCancelled') OR OrderId IS NOT NULL`
- `CK_StockMovements_AdjustmentNote`: `[Type] <> 'Adjustment' OR (Note IS NOT NULL AND LEN(Note) > 0 AND ActorUserId IS NOT NULL AND ClientRequestId IS NOT NULL)`

**Indexes:**

- `IX_StockMovements_Variant_CreatedAt` (VariantId, CreatedAtUtc DESC)
- `UX_StockMovements_OncePerOrderLine` unique (OrderId, VariantId, Type), where `[Type] IN ('OrderPlaced', 'OrderCancelled')`
- `UX_StockMovements_ClientRequestId` unique (ClientRequestId), where `ClientRequestId IS NOT NULL`

## Payments

### PaymentAttempts

Each charge attempt and its own outcome, apart from the order's payment status.

- **Deletion:** Never deleted.
- **Concurrency:** Changed only under the order lock.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  | Internal | Primary key. |
| `OrderId` | int | no |  | Internal |  |
| `SessionReference` | varchar(40) | no |  | Internal |  |
| `ProviderTransactionId` | varchar(64) | yes |  | Internal |  |
| `ClientRequestKey` | uniqueidentifier | yes |  | Internal |  |
| `Amount` | decimal(18,2) | no |  | Internal |  |
| `Currency` | char(3) | no | 'ILS' | Internal |  |
| `Status` | varchar(10) | no | 'Initiated' | Internal |  |
| `IsApplied` | bit | no | 0 | Internal | True for the one charge that paid the order. |
| `NeedsRefund` | bit | no | 0 | Internal | Set for late or duplicate charges, and when a paid order ends unfulfilled. |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |
| `CompletedAtUtc` | datetime2(3) | yes |  | Internal |  |

**Unique:** `UQ_PaymentAttempts_Id_Order` (Id, OrderId)

**Foreign keys:**

- (OrderId) → `Orders` (Id), on delete: no action

**Checks:**

- `CK_PaymentAttempts_Status`: `Status IN ('Initiated', 'Succeeded', 'Failed')`
- `CK_PaymentAttempts_Amount`: `Amount > 0 AND Currency = 'ILS'`
- `CK_PaymentAttempts_Applied`: `IsApplied = 0 OR Status = 'Succeeded'`
- `CK_PaymentAttempts_NeedsRefund`: `NeedsRefund = 0 OR Status = 'Succeeded'`
- `CK_PaymentAttempts_Completed`: `(Status = 'Initiated' AND CompletedAtUtc IS NULL) OR (Status <> 'Initiated' AND CompletedAtUtc IS NOT NULL)`

**Indexes:**

- `IX_PaymentAttempts_OrderId` (OrderId)
- `IX_PaymentAttempts_NeedsRefund` (OrderId), where `NeedsRefund = 1`
- `IX_PaymentAttempts_SessionReference` (SessionReference)
- `UX_PaymentAttempts_Session` unique (SessionReference), where `ClientRequestKey IS NOT NULL`
- `UX_PaymentAttempts_ClientRequest` unique (OrderId, ClientRequestKey), where `ClientRequestKey IS NOT NULL`
- `UX_PaymentAttempts_ProviderTransaction` unique (ProviderTransactionId), where `ProviderTransactionId IS NOT NULL`
- `UX_PaymentAttempts_OneApplied` unique (OrderId), where `IsApplied = 1`

### PaymentNotifications

Inbox of verified gateway notifications; rejects replays.

- **Deletion:** Never deleted.
- **Concurrency:** Unique `EventId`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | bigint identity | no |  | Internal | Primary key. |
| `EventId` | uniqueidentifier | no |  | Internal |  |
| `SessionReference` | varchar(40) | no |  | Internal |  |
| `ProviderTransactionId` | varchar(64) | no |  | Internal |  |
| `Outcome` | varchar(10) | no |  | Internal |  |
| `Amount` | decimal(18,2) | no |  | Internal |  |
| `Currency` | char(3) | no |  | Internal |  |
| `PayloadHash` | binary(32) | no |  | Internal |  |
| `PaymentAttemptId` | int | yes |  | Internal |  |
| `Result` | varchar(20) | no |  | Internal |  |
| `ReceivedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |

**Unique:** `UQ_PaymentNotifications_EventId` (EventId)

**Foreign keys:**

- (PaymentAttemptId) → `PaymentAttempts` (Id), on delete: no action

**Checks:**

- `CK_PaymentNotifications_Outcome`: `Outcome IN ('Succeeded', 'Failed')`
- `CK_PaymentNotifications_Result`: `Result IN ('Applied', 'RefundFlagged', 'FailureRecorded', 'NoChange', 'AmountMismatch', 'UnknownSession')`

**Indexes:**

- `IX_PaymentNotifications_SessionReference` (SessionReference)

### Refunds

Manual record that a charge was refunded outside the application. Revenue reports count it on the Asia/Jerusalem day of `RecordedAtUtc` (DEC-056).

- **Deletion:** Never deleted.
- **Concurrency:** Unique `PaymentAttemptId`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | int identity | no |  | Internal | Primary key. |
| `OrderId` | int | no |  | Internal |  |
| `PaymentAttemptId` | int | no |  | Internal |  |
| `Amount` | decimal(18,2) | no |  | Internal |  |
| `Note` | nvarchar(500) | no |  | Internal |  |
| `RecordedByUserId` | uniqueidentifier | no |  | Internal |  |
| `RecordedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |

**Unique:** `UQ_Refunds_PaymentAttemptId` (PaymentAttemptId)

**Foreign keys:**

- (PaymentAttemptId, OrderId) → `PaymentAttempts` (Id, OrderId), on delete: no action
- (OrderId) → `Orders` (Id), on delete: no action
- (RecordedByUserId) → `AspNetUsers` (Id), on delete: no action

**Checks:**

- `CK_Refunds_Amount`: `Amount > 0`
- `CK_Refunds_Note`: `LEN(Note) > 0`

**Indexes:**

- `IX_Refunds_OrderId` (OrderId)
- `IX_Refunds_RecordedAtUtc` (RecordedAtUtc), include (Amount, PaymentAttemptId)

## Notifications, settings, audit

### EmailOutbox

Order e-mails waiting to be sent, written in the same transaction as the event.

- **Deletion:** Sent rows purged after 90 days.
- **Concurrency:** Unique per order and type.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | bigint identity | no |  |  | Primary key. |
| `Type` | varchar(20) | no |  |  |  |
| `OrderId` | int | no |  |  |  |
| `RecipientEmail` | nvarchar(256) | no |  | Personal |  |
| `LanguageCode` | char(2) | no |  |  |  |
| `Status` | varchar(10) | no | 'Pending' |  |  |
| `AttemptCount` | int | no | 0 |  |  |
| `NextAttemptAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `SentAtUtc` | datetime2(3) | yes |  |  |  |
| `LastError` | nvarchar(500) | yes |  |  |  |

**Unique:** `UQ_EmailOutbox_Order_Type` (OrderId, Type)

**Foreign keys:**

- (OrderId) → `Orders` (Id), on delete: no action

**Checks:**

- `CK_EmailOutbox_Type`: `[Type] IN ('OrderConfirmed', 'OrderShipped', 'OrderDelivered', 'OrderCancelled')`
- `CK_EmailOutbox_Status`: `Status IN ('Pending', 'Sent', 'Failed')`
- `CK_EmailOutbox_Language`: `LanguageCode IN ('en', 'ar', 'he')`

**Indexes:**

- `IX_EmailOutbox_Pending` (NextAttemptAtUtc), where `Status = 'Pending'`

### StoreSettings

The single row of editable store settings. Holds no secrets.

- **Deletion:** Never deleted.
- **Concurrency:** `RowVersion`.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | tinyint | no |  |  | Primary key. |
| `StoreName` | nvarchar(100) | no |  |  |  |
| `ContactEmail` | nvarchar(256) | no |  |  |  |
| `ContactPhone` | nvarchar(30) | no |  |  |  |
| `Address` | nvarchar(300) | no |  |  |  |
| `LowStockThreshold` | int | no | 5 |  |  |
| `DeliveryFee` | decimal(18,2) | no |  |  |  |
| `FreeDeliveryThreshold` | decimal(18,2) | yes |  |  |  |
| `TaxRate` | decimal(5,2) | no | 18 |  |  |
| `NotifyOrderConfirmed` | bit | no | 1 |  |  |
| `NotifyOrderShipped` | bit | no | 1 |  |  |
| `NotifyOrderDelivered` | bit | no | 1 |  |  |
| `NotifyOrderCancelled` | bit | no | 1 |  |  |
| `UpdatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() |  |  |
| `RowVersion` | rowversion | no |  |  |  |

**Checks:**

- `CK_StoreSettings_SingleRow`: `Id = 1`
- `CK_StoreSettings_Threshold`: `LowStockThreshold >= 0`
- `CK_StoreSettings_Delivery`: `DeliveryFee >= 0 AND (FreeDeliveryThreshold IS NULL OR FreeDeliveryThreshold >= 0)`
- `CK_StoreSettings_TaxRate`: `TaxRate >= 0 AND TaxRate <= 100`

### AuditLogEntries

Append-only log of administrative and security events.

- **Deletion:** Never deleted by the application.
- **Concurrency:** Append only.

| Column | Type | Null | Default | Sensitivity | Note |
|---|---|---|---|---|---|
| `Id` | bigint identity | no |  | Internal | Primary key. |
| `ActorType` | varchar(10) | no |  | Internal |  |
| `ActorUserId` | uniqueidentifier | yes |  | Internal |  |
| `Action` | varchar(48) | no |  | Internal |  |
| `TargetType` | varchar(32) | no |  | Internal |  |
| `TargetId` | varchar(64) | no |  | Internal |  |
| `DetailsJson` | nvarchar(2000) | yes |  | Internal |  |
| `CorrelationId` | varchar(64) | yes |  | Internal |  |
| `CreatedAtUtc` | datetime2(3) | no | SYSUTCDATETIME() | Internal |  |

**Foreign keys:**

- (ActorUserId) → `AspNetUsers` (Id), on delete: no action

**Checks:**

- `CK_AuditLogEntries_Actor`: `ActorType IN ('Admin', 'Customer', 'System', 'Anonymous')`
- `CK_AuditLogEntries_Json`: `DetailsJson IS NULL OR ISJSON(DetailsJson) = 1`

**Indexes:**

- `IX_AuditLogEntries_CreatedAt` (CreatedAtUtc DESC)
- `IX_AuditLogEntries_Target` (TargetType, TargetId)
