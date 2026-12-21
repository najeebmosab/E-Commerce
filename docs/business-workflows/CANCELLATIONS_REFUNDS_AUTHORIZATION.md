# Cancellations, refunds and authorization

## Cancelling an order

| Who | When | How |
|---|---|---|
| The customer | While the order is *Pending payment*, *Confirmed* or *Processing* | **Cancel order** on the order page |
| An administrator | The same states | **Cancel order**, with an optional reason |
| The system | An unpaid electronic order whose **30-minute payment window** has ended | A background job, every minute |

**After shipment nothing can be cancelled.** Cancelling is one transaction that: returns the stock (exactly once), releases the coupon use, cancels the invoice, writes the history and queues the customer's e-mail. The payment status then follows the money:

| Before cancelling | After |
|---|---|
| Not paid (cash on delivery, or electronic and unpaid) | **Voided** |
| Paid (with a total above zero) | **Refund required** |
| Paid, zero total | **Voided** |

## Failed delivery

*Shipped → Delivery failed* is final, and the administrator must give a reason. An unpaid order becomes *Voided*; a paid order becomes *Refund required*. Stock is **not** returned automatically; an administrator corrects it with an [adjustment](INVENTORY_MANAGEMENT.md). The application has **no returns workflow**: goods coming back from a customer are not modelled.

## Refunds

The sandbox has no real money, so a refund is a **record**: on an order that needs one, the administrator picks the payment attempt that was charged and writes a note, and the order's payment status becomes **Refunded**. A refund can only be recorded for a charge that is flagged as owed, once per charge. The dashboard counts refunds of the order-paying charge on the day they were recorded and warns while any order still needs one.

| Cancelled and refunded | Delivery failed | Orders owing a refund |
|---|---|---|
| [![Cancelled](../screenshots/admin/order-cancelled-refunded-en-light-1440.webp)](../screenshots/admin/order-cancelled-refunded-en-light-1440.webp) | [![Failed](../screenshots/admin/order-delivery-failed-en-light-1440.webp)](../screenshots/admin/order-delivery-failed-en-light-1440.webp) | [![Refund required](../screenshots/admin/orders-filter-refund-en-light-1440.webp)](../screenshots/admin/orders-filter-refund-en-light-1440.webp) |

### Duplicate and late payments

A real provider may retry a notification or a customer may pay twice. The application handles these safely: each provider transaction is processed once; a **second successful charge** on an already-paid order never changes the order, it is **flagged for an administrator to refund once**; a success arriving after cancellation never reopens the order or takes stock again. The sandbox can play all of these ("duplicate notification", "duplicate charge").

## Who may do what

| Role | Can |
|---|---|
| **Guest** | Browse the catalog, use a cart, register, sign in, recover a password |
| **Customer** | All of the above, plus checkout and their **own** profile, addresses, cart, orders, invoices and payments |
| **Admin** | Everything in the administration area: catalog, inventory, orders, refunds, coupons, customers, settings, activity log |

Enforced on the **server** for every endpoint (a hidden button is never the protection). A customer asking for someone else's order gets "not found"; an unauthenticated request to an admin page is sent to sign in; a customer opening an admin address sees an "unauthorized" page. There is no default administrator account and no way to register as one; the first administrator is created from the command line. Details: [authorization matrix](../security/AUTHORIZATION_MATRIX.md) and [authentication flows](../security/AUTHENTICATION_FLOWS.md).
