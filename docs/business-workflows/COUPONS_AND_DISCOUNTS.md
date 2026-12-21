# Coupons and discounts

## Configuring a coupon (administrator)

On **Coupons** an administrator creates and edits coupons. A coupon has:

| Field | Meaning |
|---|---|
| Code | Unique, not case-sensitive |
| Type and value | **Percent** (1 to 100) or **Fixed** amount (more than zero) |
| Minimum subtotal | Optional; the cart must reach it |
| Usage limit | Optional total number of uses |
| Valid from / until | The window in which it works |
| Active | An administrator can deactivate a coupon at any time |

The list shows each coupon's state (*Active*, *Scheduled*, *Expired*, *Inactive*, or used up) and how many times it has been used.

[![Coupons](../screenshots/admin/coupons-en-light-1440.webp)](../screenshots/admin/coupons-en-light-1440.webp)

## Using a coupon (customer)

The customer types the code at checkout. The server accepts it only if it is **active, inside its dates, the subtotal meets the minimum and the usage limit is not reached**; otherwise it explains why. Then:

- **One coupon per order.**
- The discount is taken from the **subtotal**, is **capped at the subtotal**, and never reduces the delivery fee itself. Because free delivery is decided **after** the discount (subtotal minus discount at or above the threshold), a coupon can bring an order below the threshold so that the delivery fee is charged.
- The server checks the coupon **again when the order is placed**, inside the order transaction, so a limit cannot be exceeded by two customers at once.
- A use is counted when the order is placed and **released if the order is cancelled**. A failed delivery keeps its use.

## In the demonstration data

Fifteen coupons cover the situations an administrator meets: always-on welcome and standing discounts, seasonal windows that have ended, a Black Friday and a Cyber Week offer with limits, a very short flash offer, a VIP coupon with a small limit, one that is deactivated, one that is current, and one scheduled for the new year. 121 orders used a coupon (₪9,411.86 of discount). Coupons were only used inside their validity windows, which the [simulation checks](BUSINESS_SIMULATION.md) verify.
