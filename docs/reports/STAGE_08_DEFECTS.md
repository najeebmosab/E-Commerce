# Stage 08 Defect Register

Defects found while building and verifying Stage 08. Each was found by a test unless stated.

| Id | Found by | Defect | Fix | Status |
|---|---|---|---|---|
| D8-01 | `SettingsAndActivityTests` (validation) | `[Range(0, 100)]` on a `decimal` uses the `int` overload and truncates, so 100.01 and -0.01 passed validation and reached the database `CHECK`, which answered 500. | Decimal-typed `Range(typeof(decimal), ...)` plus explicit range and scale checks in `StoreSettingsService`. | Fixed |
| D8-02 | Full backend run | **Pre-existing at the Stage 07 revision** (checked on a temporary worktree): `SecurityFoundationTests.Api_description_is_served_only_in_development(Production)` failed because the test host left the sandbox simulator on in Production, which Stage 07 now refuses at startup. | The test passes `Payments:SimulatorEnabled=false` for Production. Test-only change. | Fixed |
| D8-03 | Browser layout check (`admin-stage08`, Arabic and Hebrew at 768 px) | The chart's end date label stuck out of the picture in right-to-left pages (SVG text anchors are mirrored by `direction`). | The chart is drawn with `direction: ltr`. | Fixed |
| D8-04 | Reflow test (`reflow`, administration at 320 px with text at 200 %) | A large total could not wrap and the low-stock rows could not shrink, so the dashboard scrolled sideways (216 px). | Totals may wrap, one column on narrow screens, rows wrap, `minmax(0, 1fr)` tracks. | Fixed |
| D8-05 | Frontend unit test (settings page) | The settings page asked for the settings document also when only the activity log was shown. | The request is made only in the settings section. | Fixed |
| D8-06 | Browser and unit tests | Older tests expected the placeholder page: heading "Administration", the page title, the list of administration links; the routes test timed out on the dashboard's own requests. | Expectations updated (heading "Overview", dashboard title, Customers and Settings links); the routes test answers the dashboard's requests. | Test fix (expected change) |
| D8-07 | Reading the browser run | Changing the period (7 / 30 days) shows the loading state and so returns the chart to its default view; someone reading the table view must click Table again. | None; cosmetic. | Open, non-blocking |
| PF-005 | Measurement | `GET /admin/dashboard` p95 666 ms (Debug) and 600 ms (Release) with ten requests at once; 120 ms one at a time. Target 500 ms. | None yet; needs an owner decision (index migration or short cache), see the [test report](STAGE_08_TEST_REPORT.md#performance). | Open, non-blocking |

Open items carried over unchanged: SE-001, PF-001 to PF-003, the single `mergeKey` limit, the deferred real-device, non-Chromium and screen-reader tests, native Arabic and Hebrew review, the admin product-options `[null]` observation, the Stage 07 non-blocking security observations.
