"""Builds DATA_DICTIONARY.md from the parsed schema.sql, so the two cannot drift apart.

Run from the project root:
    pwsh docs/database/tools/validate-schema.ps1 -Dump <model.json>
    python docs/database/tools/make-data-dictionary.py <model.json>
"""
import json
import pathlib
import sys

model = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
OUT = pathlib.Path(__file__).resolve().parents[1] / "DATA_DICTIONARY.md"

# group -> [(table, purpose, delete behaviour, concurrency)]
GROUPS = [
    ("Identity (ASP.NET Core Identity)", [
        ("AspNetUsers", "Accounts of both roles, with application columns (name, language, active flag).", "Never deleted; deactivated.", "Identity `ConcurrencyStamp`."),
        ("AspNetRoles", "The two roles: Admin, Customer.", "Seeded; never deleted.", "Identity `ConcurrencyStamp`."),
        ("AspNetUserRoles", "Which role a user has. Exactly one.", "Cascades with the user or role.", "Unique index on `UserId`."),
        ("AspNetUserClaims", "Identity default. Not used by the application.", "Cascade.", "-"),
        ("AspNetUserLogins", "Identity default for external logins. Not used.", "Cascade.", "-"),
        ("AspNetUserTokens", "Identity default token store. Not used for reset or refresh tokens.", "Cascade.", "-"),
        ("AspNetRoleClaims", "Identity default. Not used.", "Cascade.", "-"),
    ]),
    ("Sessions and addresses", [
        ("AuthSessions", "One signed-in browser. Revoking it ends its access and refresh tokens.", "Purged 30 days after absolute expiry.", "Conditional update on `RevokedAtUtc`."),
        ("RefreshTokens", "Rotation chain of a session. Only SHA-256 hashes are stored.", "Cascades with its session.", "Conditional update on `ConsumedAtUtc`; one unconsumed token per session."),
        ("CustomerAddresses", "A customer's address book. Orders copy the address, so editing is safe.", "Hard delete by the owner.", "Filtered unique index: one default."),
    ]),
    ("Catalog", [
        ("Categories", "Main categories and subcategories (exactly two levels, enforced by a composite foreign key).", "Delete blocked while it has products or children.", "`RowVersion`."),
        ("CategoryTranslations", "Category name per language. English required.", "Cascade.", "Via parent `RowVersion`."),
        ("Brands", "Brand names (not translated).", "Delete blocked while in use.", "`RowVersion`."),
        ("Products", "Product header and publication status.", "Never deleted; archived.", "`RowVersion`."),
        ("ProductTranslations", "Name and description per language. English required.", "Cascade.", "Via product `RowVersion`."),
        ("ProductOptions", "Up to two options of a product, such as colour and size.", "Removable only while no variant uses its values.", "Via product `RowVersion`."),
        ("ProductOptionTranslations", "Option name per language.", "Cascade.", "Via product `RowVersion`."),
        ("ProductOptionValues", "Values of an option, with an optional colour swatch.", "Removable only while unused.", "Via product `RowVersion`."),
        ("ProductOptionValueTranslations", "Value name per language.", "Cascade.", "Via product `RowVersion`."),
        ("ProductVariants", "The sellable unit: SKU and price.", "Never deleted; deactivated.", "`RowVersion`."),
        ("ProductImages", "Uploaded images, re-encoded to WebP. Files live outside the database.", "Row deleted by Admin; the file is kept if any order line refers to it.", "Filtered unique index: one primary."),
        ("ProductImageTranslations", "Alternative text per language.", "Cascade.", "-"),
    ]),
    ("Carts and coupons", [
        ("Carts", "One cart per signed-in customer. Guest carts stay in the browser.", "Kept; emptied at checkout.", "Update lock on the row; `RowVersion`."),
        ("CartItems", "One line per variant, with the price the customer last saw.", "Cascade; removed at checkout.", "Under the cart lock."),
        ("Coupons", "Percentage or fixed-amount coupons with a redemption counter.", "Never deleted; deactivated.", "Conditional update of `RedeemedCount`; `RowVersion` for edits."),
    ]),
    ("Orders", [
        ("Orders", "Order header with immutable money, address, customer and seller snapshots.", "Never deleted.", "Update lock for every change; `RowVersion` exposed to Admin."),
        ("OrderItems", "Immutable line snapshots, including translated names.", "Never deleted.", "Immutable."),
        ("OrderStatusHistory", "Append-only record of status changes, who made them and why.", "Never deleted.", "Append only."),
        ("Invoices", "Number and dates of the demonstration invoice. Content comes from the order snapshot.", "Never deleted; marked cancelled.", "Unique `OrderId`."),
        ("CouponRedemptions", "Which order used which coupon, and whether the use was released.", "Never deleted.", "Conditional update on `ReleasedAtUtc`."),
    ]),
    ("Inventory", [
        ("InventoryItems", "Quantity available to sell, per variant.", "Never deleted.", "Conditional update (`Quantity >= @n`); `RowVersion`."),
        ("StockMovements", "Append-only history of every quantity change.", "Never deleted.", "Unique per order line and type; unique client request id."),
    ]),
    ("Payments", [
        ("PaymentAttempts", "Each charge attempt and its own outcome, apart from the order's payment status.", "Never deleted.", "Changed only under the order lock."),
        ("PaymentNotifications", "Inbox of verified gateway notifications; rejects replays.", "Never deleted.", "Unique `EventId`."),
        ("Refunds", "Manual record that a charge was refunded outside the application. Revenue reports count it on the Asia/Jerusalem day of `RecordedAtUtc` (DEC-056).", "Never deleted.", "Unique `PaymentAttemptId`."),
    ]),
    ("Notifications, settings, audit", [
        ("EmailOutbox", "Order e-mails waiting to be sent, written in the same transaction as the event.", "Sent rows purged after 90 days.", "Unique per order and type."),
        ("StoreSettings", "The single row of editable store settings. Holds no secrets.", "Never deleted.", "`RowVersion`."),
        ("AuditLogEntries", "Append-only log of administrative and security events.", "Never deleted by the application.", "Append only."),
    ]),
]

# Sensitivity: Secret (credential material), Personal (identifies a person), Internal (not public).
SENSITIVE = {
    ("AspNetUsers", "PasswordHash"): "Secret", ("AspNetUsers", "SecurityStamp"): "Secret",
    ("AspNetUsers", "ConcurrencyStamp"): "Internal", ("AspNetUserTokens", "Value"): "Secret",
    ("RefreshTokens", "TokenHash"): "Secret",
    ("PaymentNotifications", "PayloadHash"): "Internal",
}
for t, cols in {
    "AspNetUsers": "UserName NormalizedUserName Email NormalizedEmail PhoneNumber FullName",
    "AuthSessions": "UserAgent",
    "CustomerAddresses": "Label RecipientName Phone City Street Building PostalCode Notes",
    "Orders": "ShipRecipientName ShipPhone ShipCity ShipStreet ShipBuilding ShipPostalCode ShipNotes CustomerName CustomerEmail",
    "EmailOutbox": "RecipientEmail",
}.items():
    for c in cols.split():
        SENSITIVE[(t, c)] = "Personal"
INTERNAL_TABLES = {"AuditLogEntries", "PaymentAttempts", "PaymentNotifications", "Refunds", "StockMovements",
                   "InventoryItems", "Coupons", "CouponRedemptions", "OrderStatusHistory"}

NOTES = {
    ("AspNetUsers", "IsActive"): "Checked on every authenticated request.",
    ("Categories", "ParentLevel"): "Computed; makes a third level impossible.",
    ("ProductVariants", "Sku"): "Case-insensitive collation.",
    ("ProductImages", "StorageKey"): "Server-generated file name; never from the upload.",
    ("InventoryItems", "Quantity"): "Available to sell.",
    ("Orders", "OrderNumber"): "`TS-` + sequence. The public identifier.",
    ("Orders", "IdempotencyKey"): "Client-generated per checkout attempt.",
    ("Orders", "RequestHash"): "SHA-256 of the request; a reused key with a different body is rejected.",
    ("Orders", "PaymentExpiresAtUtc"): "Placement time + 30 minutes for electronic orders.",
    ("OrderItems", "LineTotal"): "`UnitPrice` x `Quantity`.",
    ("PaymentAttempts", "IsApplied"): "True for the one charge that paid the order.",
    ("PaymentAttempts", "NeedsRefund"): "Set for late or duplicate charges, and when a paid order ends unfulfilled.",
    ("Carts", "LastMergeKey"): "Makes the guest-cart merge run once.",
}

tables = {t["name"]: t for t in model["tables"]}
listed = [row[0] for _, rows in GROUPS for row in rows]
missing = set(tables) - set(listed)
extra = set(listed) - set(tables)
unknown = [k for k in list(SENSITIVE) + list(NOTES) if k[0] not in tables or k[1].strip("[]") not in [c["name"].strip("[]") for c in tables[k[0]]["columns"]]]
if missing or extra or unknown:
    sys.exit(f"dictionary out of step with schema: missing={missing} extra={extra} unknown columns={unknown}")


def esc(s):
    return s.replace("|", "\\|")


lines = [
    "# Data Dictionary",
    "",
    "Generated from [schema.sql](schema.sql) by [tools/make-data-dictionary.py](tools/make-data-dictionary.py). Edit those, not this file.",
    "",
    f"{len(tables)} tables: 7 from ASP.NET Core Identity and {len(tables) - 7} application tables.",
    "",
    "**Sensitivity:** `Secret` credential material, never returned or logged. `Personal` identifies a person; returned only to its owner or an Admin, redacted from logs. `Internal` Admin or server only. Blank: may be public.",
    "",
    "Defaults, keys, foreign keys (with delete behaviour), checks and indexes are listed under each table.",
]
n = 0
for group, rows in GROUPS:
    lines += ["", f"## {group}"]
    for name, purpose, delete, concurrency in rows:
        n += 1
        t = tables[name]
        lines += ["", f"### {name}", "", purpose, "", f"- **Deletion:** {delete}", f"- **Concurrency:** {concurrency}", "",
                  "| Column | Type | Null | Default | Sensitivity | Note |", "|---|---|---|---|---|---|"]
        pk = next(k for k in t["keys"] if k["primary"])
        for c in t["columns"]:
            cname = c["name"]
            bare = cname.strip("[]")
            typ = "computed, persisted" if c["computed"] else c["type"]
            if c["identity"]:
                typ += " identity"
            sens = SENSITIVE.get((name, cname)) or SENSITIVE.get((name, bare)) or ("Internal" if name in INTERNAL_TABLES else "")
            note = NOTES.get((name, bare), "")
            if bare in pk["columns"]:
                note = ("Primary key. " + note).strip()
            lines.append(f"| `{bare}` | {typ} | {'yes' if c['nullable'] and bare not in pk['columns'] else 'no'} | "
                         f"{esc(c['default']) if c['default'] else ''} | {sens} | {note} |")
        uniques = [k for k in t["keys"] if not k["primary"]]
        if len(pk["columns"]) > 1:
            lines += ["", f"**Primary key:** ({', '.join(pk['columns'])})"]
        if uniques:
            lines += ["", "**Unique:** " + "; ".join(f"`{k['name']}` ({', '.join(k['columns'])})" for k in uniques)]
        if t["fks"]:
            lines += ["", "**Foreign keys:**", ""]
            for f in t["fks"]:
                action = "cascade" if f["onDelete"] == "Cascade" else "no action"
                lines.append(f"- ({', '.join(f['columns'])}) → `{f['refTable']}` ({', '.join(f['refColumns'])}), on delete: {action}")
        if t["checks"]:
            lines += ["", "**Checks:**", ""]
            for k in t["checks"]:
                lines.append(f"- `{k['name']}`: `{k['expression']}`")
        ix = [i for i in model["indexes"] if i["table"] == name]
        if ix:
            lines += ["", "**Indexes:**", ""]
            for i in ix:
                extra_txt = (f", include ({', '.join(i['include'])})" if i["include"] else "") + (f", where `{i['filter']}`" if i["filter"] else "")
                lines.append(f"- `{i['name']}`{' unique' if i['unique'] else ''} ({', '.join(i['columns'])}){extra_txt}")

OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"wrote {OUT.name}: {n} tables")
