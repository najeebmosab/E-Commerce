# Component Catalog

Every component below is used by the pages and shown live in [components.html](components.html). Pages compose these; they do not carry their own versions.

Functions are in [assets/js/core.js](assets/js/core.js) (`UI.*`) unless noted. They describe the prototype only; Phase 03 chooses the production technology.

## Actions

| Component | Markup / function | Rules |
|---|---|---|
| Primary button | `.btn.primary` | One per view. Full width in phone forms and docks. |
| Secondary button | `.btn.secondary` | Alternative or cancel. |
| Destructive button | `.btn.danger` | Only inside a confirmation or an urgent notice. |
| Quiet destructive | `.btn.danger-outline` | Starts a destructive flow from a page. |
| Icon button | `.icon-btn` | 48 px. Needs `aria-label`. |
| Link button, text link | `.link-btn`, `.text-link` | Low-emphasis actions and navigation. |

States: default, hover, pressed, focus-visible, disabled (45% opacity, `not-allowed` cursor).

## Forms

| Component | Function | Rules |
|---|---|---|
| Text, email, phone, password, date, textarea, select | `field({...})` | Visible label; optional fields are marked; hint under the control; `dir="ltr"` for emails, phones, SKUs and amounts. |
| Password reveal | built into `field` | Toggle button with its own label. |
| Checkbox | `check({...})` | The whole row is the target. |
| Switch | `toggle({...})` | Settings that are on or off. |
| Radio cards | `radioCards(name, options, current, label)` | Choices that need a sentence of explanation, such as payment method. |
| Quantity stepper | `stepper(value, {...})` | Minus and plus disable at the limits. |
| Validation | `validate(form, rules)` | Inline message per field and a focusable summary that links to each one. |

## Search, filters, selection

| Component | Function / class | Rules |
|---|---|---|
| Search | `searchBox(id, label, value)` | Pill with icon; label for screen readers. |
| Filter chips | `chips(action, options, current, label)` | Single choice with counts; `aria-pressed`. Scrolls sideways on phones. |
| Active filter tag | `.tag` | Removable; shows what is filtering the list. |
| Filter panel | store listing | Side panel on desktop, full dialog on phones. |
| Sort | `.sort` | Native select. |
| Variant selectors | product page | Colour swatches with names, size buttons; unavailable combinations are labelled, not hidden. |

## Navigation

| Component | Where | Rules |
|---|---|---|
| Store header | `storeShell` | Search-first on home and listing; back bar on sub-pages. |
| Store tab bar | phones | Shop, Cart (with count), Account. |
| Admin tab bar | below 64em | Four destinations plus "More". |
| Admin side rail | from 64em | All eight pages plus "View store". |
| Preferences sheet | `prefsButton()` | Language and theme. |
| Tabs, segmented tabs | `tabs(items, current, label)` | Switch between views of one subject. |
| Section navigation | `.settings-nav` | Pills on phones, side list on desktop. |
| Pagination | `pager(page, perPage, total)` | "1 to 8 of 13" with Previous and Next. |
| Checkout steps | `.steps` | Real sequence: address, payment, review. Completed steps are links back. |

## Overlays

| Component | Function | Rules |
|---|---|---|
| Bottom sheet | `sheet(id, title, body)` | Sheet on phones, centred dialog from 40em. Row actions, preferences, more menu. |
| Form dialog | `modal({...})` | Title, scrolling body, fixed actions. `onSubmit` returning `false` keeps it open. |
| Confirmation | `confirm({...})` | States the consequence; destructive confirm button is red and named after the action. |
| Full-screen editor | product editor | Full screen on phones, side panel on wide screens; Save stays visible. |
| Toast | `toast(message)` | Announced politely; sits above the tab bar. |

## Display

| Component | Function / class | Rules |
|---|---|---|
| Studio stage | `stage(image, alt)` | Backdrop and floor in the tessel shape. |
| Product card | `productCard(product)` (store-shop.js) | Image, name, brand, price, stock note, quick add. The whole card opens the product. |
| Gallery | product page | Swipe on phones, thumbnails beside the image on desktop. |
| Price | `money(n)` | Always isolated left-to-right. |
| Status chip | `orderChip`, `payChip`, `chip` | Text plus colour. |
| Stock indicator | `stockState`, `stockText` | In stock, only N left, out of stock. |
| Data list | `dataList({cols, rows})` | Table-like grid from 64em; stacked cards with labelled values on phones. |
| Order lines and summary | `miniLines`, `summary` | VAT included line under the total. |
| Timeline | `timeline(order)` (store-account.js) | Order progress; failed and cancelled end in a red mark. |
| Invoice | `invoice(order)` (store-account.js) | Printable; marked as a demonstration document. |
| Headline figures | `.kpis` | One large figure, two smaller. |
| Sales chart | `salesChart(element)` | 7 or 30 days, bars or line, tooltip, table view, mirrored in RTL. |
| History and logs | `.history`, `.log`, `.attempts` | Newest first, read only. |

## Feedback and states

| Component | Function | Rules |
|---|---|---|
| Notice | `notice(kind, title, body, action)` | `ok`, `info`, `warn`, `danger`. For things that stay on the page. |
| Empty state | `empty(icon, title, body, action)` | Says what is missing and offers the next step. |
| Error state | `errorState()` | What failed, with "Try again". |
| Skeleton | `skeleton(kind)` | `grid`, `list`, `detail`, `form`, `dash`; matches the layout it replaces. |
| Result screen | `.result` | Order confirmation, payment failure, password messages. |

Add `?state=loading`, `?state=error` or a page-specific state to any page URL to see them; the preview hub lists every one.
