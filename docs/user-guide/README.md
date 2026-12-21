# User guide

How to use the Tessel demonstration shop. All screenshots show the **synthetic** demonstration data (fictional customers and orders, sandbox payments); see [Business simulation](../business-workflows/BUSINESS_SIMULATION.md).

| You are | Read |
|---|---|
| Shopping | [Using the storefront](STOREFRONT.md) |
| A customer with an account | [Your account, orders and invoices](ACCOUNT_AND_ORDERS.md) |
| Running the shop | [Using the administration area](ADMINISTRATION.md) |

**Language and theme.** The globe in the header switches between English, Arabic and Hebrew (Arabic and Hebrew mirror the whole layout, right to left); the moon or sun switches between light and dark. Both choices are remembered in the browser.

**Phones.** The storefront and the account pages are built for phones down to 320 pixels wide; menus become compact, filters open as a sheet and tables turn into lists. The administration area is designed mainly for larger screens: at 320 pixels some of its pages (inventory, orders, coupons) are slightly wider than the screen and clip content at the right edge. See the [known issues](../../KNOWN_ISSUES.md).

**Demo accounts.** Customers are listed in the administration area under *Customers*; their credentials are kept in a local, git-ignored file and are never published. The administrator account is created from the command line (see the installation section of the [README](../../README.md)).

For why the shop behaves as it does (stock, payment, cancellations), see [Business workflows](../business-workflows/README.md).
