# Reporting and activity

## The dashboard

The administration **Overview** is the only reporting page; the application has no separate reports or analytics section. It answers "how are we doing" in numbers that follow fixed rules:

| Figure | Meaning |
|---|---|
| **Net sales** | Money collected minus refunds recorded, all time |
| **Collected** | Money collected, counted on the day it was collected |
| **Refunded** | Refunds recorded on the day they were recorded, **only for the charge that actually paid the order** (refunds of duplicate or late charges are recorded but not counted here) |
| **Orders** | Orders counted as sales: every order except *Cancelled* ones and those still *awaiting electronic payment* (cash-on-delivery orders and failed deliveries are counted) |
| **Customers** | Registered customers |
| **Daily sales** | A 7- or 30-day chart (also available as a table), in the shop's time zone (Jerusalem) |
| **Recent orders**, **low stock**, **best sellers** | Shortcuts into the order and inventory pages |

A yellow banner appears while any order is waiting for a refund to be recorded, with a button to list them. Every figure comes from the server; the browser only displays them.

| English | Arabic (RTL) | Hebrew (dark) | Phone |
|---|---|---|---|
| [![Dashboard](../screenshots/admin/dashboard-en-light-1440.webp)](../screenshots/admin/dashboard-en-light-1440.webp) | [![Dashboard Arabic](../screenshots/admin/dashboard-ar-light-1440.webp)](../screenshots/admin/dashboard-ar-light-1440.webp) | [![Dashboard Hebrew](../screenshots/admin/dashboard-he-dark-1440.webp)](../screenshots/admin/dashboard-he-dark-1440.webp) | [![Dashboard phone](../screenshots/admin/dashboard-en-light-390.webp)](../screenshots/admin/dashboard-en-light-390.webp) |

> The dashboard shows the **synthetic** year described in [Business simulation](BUSINESS_SIMULATION.md): the figures are not real revenue.

## Store settings

**Settings → Store settings** holds the values the business rules read: store name and contact details, the low-stock threshold, the flat delivery fee and the free-delivery threshold, the tax rate, and four switches that turn the order e-mails (confirmed, shipped, delivered, cancelled) on or off (prices include tax; the rate only determines the tax portion shown). A change applies to new orders; existing orders keep their own snapshot.

[![Settings](../screenshots/admin/settings-en-light-1440.webp)](../screenshots/admin/settings-en-light-1440.webp)

## Activity log

**Settings → Activity log** is a read-only list of the main actions administrators and the system performed, newest first, for example order status changes, refunds recorded, payments received, orders cancelled or expired, stock adjustments, coupon changes, catalogue changes and customer deactivation. It is not guaranteed to list every possible event. Each row shows the action, its subject, who did it, a short detail and the time. It cannot be edited from the application.

[![Activity log](../screenshots/admin/activity-log-en-light-1440.webp)](../screenshots/admin/activity-log-en-light-1440.webp)

## What is not there

No exports, scheduled reports, profit or margin figures, tax filings or accounting integration. Invoices are demonstration documents without legal tax validity.
