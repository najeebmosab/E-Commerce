# Project Structure

Layout of the single repository. Stage 01 created the skeleton; feature folders appear with the stage that fills them.

```
e-ecommerc/
├─ backend/
│  ├─ ECommerce.sln
│  ├─ Directory.Build.props          nullable, warnings as errors, analyzers
│  ├─ Directory.Packages.props       central, exact package versions
│  ├─ .config/dotnet-tools.json      pinned dotnet-ef
│  ├─ src/
│  │  ├─ ECommerce.Domain/
│  │  │  ├─ Catalog/  Inventory/  Carts/  Orders/  Payments/  Coupons/  Settings/
│  │  │  └─ Common/                  Money, Result, DomainError
│  │  ├─ ECommerce.Application/
│  │  │  ├─ Abstractions/            IAppDbContext, IOrderLock, IStockWriter, ICouponWriter,
│  │  │  │                           IFileStore, IEmailSender, ICurrentUser, IPaymentGateway
│  │  │  └─ Features/
│  │  │     ├─ Catalog/  Cart/  Checkout/  Orders/  Payments/  Inventory/
│  │  │     └─ Customers/  Coupons/  Dashboard/  Settings/  Account/
│  │  ├─ ECommerce.Infrastructure/
│  │  │  ├─ Persistence/             DbContext, Configurations, Migrations, SQL locks
│  │  │  ├─ Identity/                user, sessions, tokens
│  │  │  ├─ Payments/                simulated gateway, signature
│  │  │  ├─ Email/  Files/  Jobs/
│  │  └─ ECommerce.Api/
│  │     ├─ Controllers/             one controller per API group
│  │     ├─ Auth/  Errors/  Middleware/
│  │     └─ Program.cs               composition root
│  └─ tests/
│     ├─ ECommerce.UnitTests/        Domain, Application logic, architecture rules
│     └─ ECommerce.IntegrationTests/ HTTP + real SQL Server
├─ frontend/
│  ├─ src/app/
│  │  ├─ core/                       session, http, i18n, theme, errors, guards
│  │  ├─ shared/ui/                  design system components
│  │  ├─ shared/util/                pipes, formatting, validators
│  │  └─ features/
│  │     ├─ storefront/              home, products, product, cart, checkout, orders, profile
│  │     ├─ auth/                    sign-in, register, forgot, reset
│  │     └─ admin/                   dashboard, products, categories, inventory,
│  │                                 orders, customers, coupons, settings
│  ├─ src/styles/                    tokens, base (from the approved design)
│  └─ public/i18n/<feature>/{en,ar,he}.json
├─ e2e/                              Playwright
├─ docs/
├─ .editorconfig  .gitignore
└─ README.md
```

## Naming

| Thing | Convention |
|---|---|
| Use case | `PlaceOrder` folder with `PlaceOrderHandler`, request and response records |
| Test | `Method_condition_result`; acceptance tests carry the ID: `AC_INV_05_only_one_of_ten_orders_succeeds` |
| Angular component | `product-card.component.ts`, selector `app-product-card` |
| Translation key | `feature.area.item`, e.g. `checkout.review.placeOrder` |

## Where a change goes

A new field on a product: Domain entity → EF configuration and migration → Application DTO and handler → Api contract → `api_spec.py` → Angular type and form → translations in three languages → tests.
