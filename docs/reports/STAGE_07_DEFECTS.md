# Stage 07 Defect Register

Defects found while building and verifying Stage 07. Each was found by a test, not by reading, unless stated.

| Id | Found by | Defect | Fix | Status |
|---|---|---|---|---|
| D7-01 | `OrderCancelTests` (customer, customer, admin and the expiry sweep racing on one order) | The order lock was taken through the `OrderNumber` index, so a writer that locked by id was not kept out and a legitimate race ended in `concurrency_conflict`. | The lock is always taken on the primary key. | Fixed (step 3) |
| D7-02 | Browser test `admin-orders` (refund) | The administrator reason dialog had `<form (ngSubmit)>` without `[formGroup]`, so pressing the button submitted the form natively, reloaded the page and sent nothing. A first version of the test passed by accident while the page reloaded; it now waits for the refunded attempt to show. | The dialog owns a `FormGroup` bound with `[formGroup]`. | Fixed (step 5) |
| D7-03 | Angular warning NG0956 | The list of allowed moves was tracked by identity and was rebuilt on each refresh. | `track $index`. | Fixed (step 5) |
| D7-04 | Browser accessibility check (`orders-languages`) | The checkout address list was a `ul` with `role="radiogroup"` whose children were not list items (axe `listitem`). | A `fieldset` with a hidden `legend`; rows are `div`s. | Fixed (step 7) |
| D7-05 | Browser test (`orders-languages`) | The checkout page asked for a quote that the server refuses (422) while the coupon box held an unknown code; the test harness treats any unexpected 4xx as a failure. The 422 is the intended answer. | The test states that this one answer is expected. No product change. | Test fix |
| D7-06 | 20x repetition of the concurrency and payment tests | `A_notification_outside_the_replay_window...` failed twice in about 50 runs: the test clock runs in real time, and the "now + 301 s" value became "now + 300 s" once a second passed while the three requests were made. The product check was right; the test was sitting on the edge. | The values are now 330 s and 270 s, well clear of the edge, with a comment. 30 further runs passed. | Test fix |
| D7-07 | Browser tests `shells` | The shell tests listed the links each role may see; they did not know about My Orders, Orders and Coupons. | The expected lists were updated. | Test fix (expected change) |
| D7-08 | Reading the finished page (screenshot) | The order page said "1 items". | Count-neutral wording ("Items (1)") in English, Arabic and Hebrew. | Fixed (step 7) |
| D7-09 | Rate-limit test written in step 7 | The first version of the place-order rate-limit test sent an empty body, which model validation refuses before the limiter runs. | The test sends a well-formed request. | Test fix |

No defect remains open. Open items carried over unchanged: SE-001, PF-001 to PF-003, the single `mergeKey` limit, the deferred real-device, non-Chromium and screen-reader tests, native Arabic and Hebrew review, and the product-options `[null]` observation.

Independent review (closure): R1 to R3 Low findings fixed, see the [closure report](STAGE_07_CLOSURE_REPORT.md).
