# Order fulfilment (administration)

How an administrator receives an order, processes it, ships it and completes it. Everything is on the **Orders** page of the administration area; it is for administrators only.

## 1. Receiving orders

New orders appear at the top of the order list and in the dashboard's *Recent orders*. Each row shows the order number, customer, total, a status badge and a payment badge, and the placement time. The list can be searched by order number, customer name or e-mail and filtered by status. A separate **Refund required** filter lists orders where money is owed back.

| All orders | Confirmed, waiting to be processed | Shipped |
|---|---|---|
| [![Orders](../screenshots/admin/orders-en-light-1440.webp)](../screenshots/admin/orders-en-light-1440.webp) | [![Confirmed](../screenshots/admin/orders-filter-confirmed-en-light-1440.webp)](../screenshots/admin/orders-filter-confirmed-en-light-1440.webp) | [![Shipped](../screenshots/admin/orders-filter-shipped-en-light-1440.webp)](../screenshots/admin/orders-filter-shipped-en-light-1440.webp) |

## 2. The order's life

```mermaid
stateDiagram-v2
    [*] --> PendingPayment: electronic order placed
    [*] --> Confirmed: cash on delivery, or zero total
    PendingPayment --> Confirmed: verified payment
    PendingPayment --> Cancelled: customer cancels / 30-minute window ends
    Confirmed --> Processing: admin
    Confirmed --> Cancelled: customer or admin
    Processing --> Shipped: admin
    Processing --> Cancelled: customer or admin
    Shipped --> Delivered: admin
    Shipped --> DeliveryFailed: admin
```

An administrator can only choose the next legal step; the screen offers only the buttons that are allowed. **Cancelling is possible only before shipment.**

## 3. Working an order

Open an order to see everything in one place: the **actions** available now, **payment** details and attempts, the **items** (as they were when ordered), the **history** with who did what and when, the **customer** and the **summary** with discount, delivery fee and tax.

| Confirmed or processing | Shipped (can be delivered or failed) | Delivered |
|---|---|---|
| [![Processing](../screenshots/admin/order-processing-en-light-1440.webp)](../screenshots/admin/order-processing-en-light-1440.webp) | [![Shipped](../screenshots/admin/order-shipped-en-light-1440.webp)](../screenshots/admin/order-shipped-en-light-1440.webp) | [![Delivered](../screenshots/admin/order-delivered-en-light-1440.webp)](../screenshots/admin/order-delivered-en-light-1440.webp) |

Typical path: **Confirmed → Start processing → Mark shipped → Mark delivered.** What each step does behind the scenes:

- **Every change is written** to the order history (status, payment status, actor, time, reason) and to the administrator audit log, and queues the customer's e-mail (shipped, delivered, cancelled) if that notification is switched on in settings.
- **Delivered** sets a cash-on-delivery payment to *Paid* (money is collected at the door); an electronic order was already paid.
- **Delivery failed** is a final state. Stock is **not** returned automatically (the goods are physically somewhere), so the administrator corrects stock with a manual adjustment; see [Inventory management](INVENTORY_MANAGEMENT.md). An unpaid order becomes *Voided*; a paid one becomes *Refund required*.
- Two administrators cannot overwrite each other: every change carries the order's row version, and a stale screen is refused and reloaded.

## 4. When it does not go to plan

[Cancellations, refunds and authorization](CANCELLATIONS_REFUNDS_AUTHORIZATION.md) covers cancelling, failed deliveries and recording refunds.

| Cancelled and refunded | Delivery failed |
|---|---|
| [![Cancelled](../screenshots/admin/order-cancelled-refunded-en-light-1440.webp)](../screenshots/admin/order-cancelled-refunded-en-light-1440.webp) | [![Failed](../screenshots/admin/order-delivery-failed-en-light-1440.webp)](../screenshots/admin/order-delivery-failed-en-light-1440.webp) |

Order pages in Arabic, Hebrew and on a phone: [Visual showcase, administration](../visual-showcase/admin.md).
