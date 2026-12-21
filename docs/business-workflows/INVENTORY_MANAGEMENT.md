# Inventory management

Stock is kept **per variant** (for example one colour in one size), in one warehouse. The stored number is the quantity **available to sell**, a whole number that can never go below zero.

## Monitoring stock

The **Inventory** page lists every variant with its available quantity and a status. Three filters show how healthy stock is: **All**, **Low stock** (at or below the threshold set in [settings](REPORTING_AND_ACTIVITY.md), 5 by default) and **Out of stock**. The dashboard also lists the lowest-stock variants. Search finds a variant by product name or SKU.

| All variants | Low stock | Out of stock (dark theme) |
|---|---|---|
| [![All](../screenshots/admin/inventory-en-light-1440.webp)](../screenshots/admin/inventory-en-light-1440.webp) | [![Low](../screenshots/admin/inventory-low-en-light-1440.webp)](../screenshots/admin/inventory-low-en-light-1440.webp) | [![Out](../screenshots/admin/inventory-out-en-dark-1440.webp)](../screenshots/admin/inventory-out-en-dark-1440.webp) |

## What changes stock

Stock changes in exactly four ways, and **every change writes an append-only movement row** (variant, signed change, resulting quantity, reason, order or administrator, time):

| Event | Effect |
|---|---|
| An order is placed | Deducts the quantity, in the same transaction as the order. If any line is short, **nothing** is deducted and the order is refused. |
| An order is cancelled (by the customer, an administrator, or the 30-minute payment window) | Returns the quantity, **exactly once**. |
| An administrator **adjusts** stock | Adds or removes a quantity (for example a supplier delivery, or damaged goods), with a **required reason**. The quantity is a change, not a new total, and a repeated request with the same id changes nothing. |
| The product is first set up | One *initial* movement records the opening quantity. |

A cancelled order gives stock back; a **failed delivery** does not (see [Order fulfilment](ORDER_FULFILMENT.md)).

## Replenishing and correcting

Use **Adjust** on a variant, enter a positive number for a delivery or a negative one for a write-off, and give the reason. The adjustment is audited. The variant's **movement history** shows every change with its reason and, for sales, the order number.

## Concurrency and safety

Two customers buying the last unit at the same time cannot both succeed: stock is taken with one conditional update that only succeeds if enough remains, backed by a database constraint that forbids negative stock. Details: [transaction strategy](../database/TRANSACTION_STRATEGY.md) and the read-only [reconciliation](../../tools/reconciliation/reconcile-orders.sql), which proves after the fact that every variant's stock equals its latest movement and that every order line took its stock exactly once.

## In the demonstration data

The simulated year includes 63 restocks, 19 write-offs, 1,008 sale deductions and 83 cancellation returns, and leaves some variants low or out of stock on purpose; see [Business simulation](BUSINESS_SIMULATION.md).
