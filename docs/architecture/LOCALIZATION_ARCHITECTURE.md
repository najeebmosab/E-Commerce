# Localization Architecture

English (`en`, default, LTR), Arabic (`ar`, RTL), Hebrew (`he`, RTL). Currency ILS. Rules: DEC-006, DEC-013, DEC-017, BR-L10N-01.

Two separate things are localized, in two separate ways:

| | Interface text | Catalog content |
|---|---|---|
| Examples | Buttons, labels, errors, statuses | Product and category names, descriptions, option names, image alt text |
| Written by | Developers | Admin |
| Stored in | JSON files in the frontend | Translation tables |
| Delivered by | ngx-translate | API, chosen by `Accept-Language` |

## Interface text

**Files:** `public/i18n/<feature>/<lang>.json` (`common`, `storefront`, `admin`, `auth`).

**Loading (DEC-067):** all four files of the active language are loaded together before the first render, and again on a language change. A file that fails is retried on its own. Shoppers therefore also download the administration texts, which are interface words and contain nothing private. Splitting the files by route can be reconsidered if their size starts to matter.

**Keys:** `feature.area.item` in camelCase. Reserved groups:

| Group | Example |
|---|---|
| Account failures | `auth.failure.*` |
| Catalog administration failures | `admin.failure.<code>` (see the [error codes](../api/API_ERROR_CONTRACT.md#error-codes)) |
| Field validation | `common.field.too_short` with `{{min}}` |

Order and payment status texts are added with the stages that show them.

Whole sentences with placeholders, never concatenated fragments. Counts are worded as "label: number" (for example "Products: 4"), which needs no plural forms; plural selection is not built.

**No user-facing string is written inside a reusable component**; it receives text or a key.

**Fallback:** a missing key falls back to English. A build test compares the key sets of the three languages and fails on any difference, so fallback should never be seen.

## Choosing and keeping the language

1. Saved choice in `localStorage` (`lang`).
2. Otherwise English (DEC-017: English is the default; the browser language does not override it).
3. When signed in, a change is also saved to the profile (`PUT /me`), and on a new device the profile's language is applied after sign-in.

Switching updates `<html lang dir>`, reloads translations and refetches catalog data **without reloading the page**, so the cart and form input survive (AC-NFR-11).

## Direction

`dir="rtl"` for `ar` and `he`. CSS uses logical properties only. Directional icons are mirrored; product images, digits, prices, SKUs, order numbers, e-mails and phone numbers are not, and are isolated with `<bdi dir="ltr">` ([design rules](../design/final/DESIGN_SYSTEM.md#8-left-to-right-and-right-to-left)). Bootstrap's mirrored stylesheet replaces the left-to-right one on language change (only one is ever applied). ng-bootstrap overlays are checked in RTL when each component is introduced.

## Formatting

Native `Intl` APIs through two pipes, so no locale data packages are needed:

| Value | Rule |
|---|---|
| Money | `₪1,234.00`, two decimals, always isolated LTR |
| Numbers | Western digits in all three languages (`numberingSystem: 'latn'`), as designed |
| Dates | `Intl.DateTimeFormat` with `en-GB`, `ar`, `he`, in `Asia/Jerusalem`, Gregorian calendar |

## Catalog content

- Tables: `CategoryTranslations`, `ProductTranslations`, `ProductOptionTranslations`, `ProductOptionValueTranslations`, `ProductImageTranslations`.
- **English is mandatory**; Arabic and Hebrew are optional.
- The server resolves each field separately: requested language, else English. A product with an Arabic name but no Arabic description shows the English description. Known limitation: the API does not say which fields fell back, so such text is not tagged `lang="en"` for screen readers.
- Storefront search matches a product name in any of the three languages. The administrator can also search by SKU.
- Brand names and SKUs are not translated.

**Editing (Admin):** the product and category forms show English (required) with Arabic and Hebrew fields beside it, each input with its own `dir` and `lang`. Clearing an optional field removes that translation. This is the designed editor; there is no translation workflow or management module.

## History

Orders copy product and option names in all three languages at placement, so a later rename or deleted translation does not change an old order. The page shows the viewer's current language, falling back to English. Addresses are stored exactly as typed.

## Server-side text

Only e-mails and the invoice are rendered with language in mind. E-mail templates are resource files keyed by the order's `LanguageCode`, with RTL markup for Arabic and Hebrew. API error `title` text stays English; the client translates the `code`.

## Review

Arabic and Hebrew wording needs review by native speakers before any public release. This is still open from Phase 02.
