# Customer management (administration)

The **Customers** page is the administrator's view of the people who have registered. Customers register themselves in the storefront; nobody can register as an administrator.

## The list

Search by name or e-mail and filter **All / Active / Deactivated**. Each row shows the customer's name and e-mail, status, how many orders they have placed and when they joined.

| English | Hebrew (RTL, dark) | Phone |
|---|---|---|
| [![Customers](../screenshots/admin/customers-en-light-1440.webp)](../screenshots/admin/customers-en-light-1440.webp) | [![Customers, Hebrew](../screenshots/admin/customers-he-dark-1440.webp)](../screenshots/admin/customers-he-dark-1440.webp) | [![Customers, phone](../screenshots/admin/customers-en-light-390.webp)](../screenshots/admin/customers-en-light-390.webp) |

## A customer's record

A customer's page shows their contact details and preferred language, when they joined, how many orders they have, and their **latest orders**, each linking to the full order in [Order fulfilment](ORDER_FULFILMENT.md).

[![Customer detail](../screenshots/admin/customer-detail-en-light-1440.webp)](../screenshots/admin/customer-detail-en-light-1440.webp)

## What an administrator can do

- **Deactivate** a customer account. It takes effect **immediately**: the person is signed out everywhere, cannot sign in, and their sessions stop working at once rather than at token expiry. Their orders and history are kept.
- **Reactivate** it again.
- An **administrator account can never be deactivated** from this screen.

Administrators cannot see or change a customer's password, and the activity log records each deactivation and reactivation with the administrator who did it ([Reporting and activity](REPORTING_AND_ACTIVITY.md)).

## What a customer can see

Only their own data. Another customer's order, address or invoice is answered as "not found", not "forbidden", so its existence is not revealed ([authorization](CANCELLATIONS_REFUNDS_AUTHORIZATION.md#who-may-do-what)).
