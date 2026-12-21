# Business workflows

How the commercial processes of the shop work, and how the parts of the application cooperate to run them. Every workflow here describes **behaviour that exists in the application**; where something is not implemented it says so. The pictures are screenshots of the running application with its [synthetic demonstration data](BUSINESS_SIMULATION.md) (fictional customers and orders, sandbox payments).

| Workflow | Who | Page |
|---|---|---|
| Buying: browse, cart, coupon, checkout, payment, tracking, invoice | Customer | [Customer purchasing journey](CUSTOMER_PURCHASING_JOURNEY.md) |
| Receiving an order, processing, shipping, completing | Administrator | [Order fulfilment](ORDER_FULFILMENT.md) |
| Stock levels, restocking, adjustments, low stock, history | Administrator | [Inventory management](INVENTORY_MANAGEMENT.md) |
| Coupon configuration, valid use and limits | Administrator, customer | [Coupons and discounts](COUPONS_AND_DISCOUNTS.md) |
| Customer records, order history, deactivation | Administrator | [Customer management](CUSTOMER_MANAGEMENT.md) |
| Dashboard and the activity log | Administrator | [Reporting and activity](REPORTING_AND_ACTIVITY.md) |
| Cancellation, failed delivery, refunds, who may do what | All | [Cancellations, refunds and authorization](CANCELLATIONS_REFUNDS_AUTHORIZATION.md) |
| How the demo history was produced and checked | Maintainer | [Business simulation](BUSINESS_SIMULATION.md) |

## The parts and how they work together

```
Storefront (Angular)            Administration (Angular)
  catalog, cart, checkout         orders, inventory, coupons, customers, settings
        │                                  │
        └────────── REST API (ASP.NET Core) ──────────┘
                    │ price, stock, coupon, tax and state rules run here, inside transactions
                    ▼
        SQL Server: orders (snapshots), stock movements, payment attempts,
        invoices, refunds, coupon redemptions, audit log, e-mail outbox
                    ▲
     sandbox payment simulator ── signed notifications ──▶ payment webhook
```

- **The server decides every number.** The browser never sends a price; it sends the total it was shown, and the order is refused if the server's total differs.
- **Placing an order is one transaction:** it checks the price, deducts stock, counts the coupon, writes the order, its lines, its history and (for cash on delivery or a free order) the invoice. A retry with the same idempotency key returns the original order.
- **State machines** keep the order and its payment consistent: an order can only move along its allowed transitions, and cancelling gives stock back exactly once.
- **Payments are a sandbox:** a signed notification, verified by the server, is the only thing that marks an order paid.
- **Everything an administrator does is logged**, and customer e-mails go through an outbox (in this demo they are written to files).

Rules in full: [business rules](../product/BUSINESS_RULES.md), [workflows](../architecture/BUSINESS_WORKFLOWS.md), [state machines](../architecture/STATE_MACHINES.md), [transactions](../database/TRANSACTION_STRATEGY.md).
