# Stage 05 security and code review

2026-12-14, revision `f3143a8`. A self-review and automated tests by the implementing agent, **not an independent assessment**.

## Security

| Control | How | Tested |
|---|---|---|
| Administrators only | `AdminControllerBase` on all three endpoints; answers are not cached | 401 and 403 per endpoint; authorization matrix |
| Injection | EF Core queries; the one raw statement (the stock update) passes its values as parameters | Review |
| Over-posting | Unknown JSON members are refused; the request has no total, type or actor field | A body with `quantity` is refused |
| Who did it | Actor taken from the token, never from the request; movement and audit entry in the same transaction | `StockAdjustmentTests` |
| Negative stock | Conditional update, and `CK_InventoryItems_Quantity` behind it | Parallel removals |
| Replay | Unique index on `clientRequestId` | Sequential and parallel repeats |
| The reason text | Trimmed, at most 500 characters, shown as text | Length and blank refused |
| Secrets | Scan of the changed lines: no finding (one match is a test passing an environment variable on) | |

## Dependencies

No package added or changed. NuGet: no vulnerable package. `npm audit --omit=dev`: 0. `e2e/`: 0. `frontend/` all: 18 (1 high, 17 moderate), the same counts as at Stage 04. [SE-001](../security/SECURITY_EXCEPTIONS.md) stays open, not fixed.

## Code review

Checked: transaction boundaries and retry behaviour, the races around the request identifier, query counts, the dialog's state after each kind of failure, focus after a reload, reuse of the shared components. The two layout defects found are in the [register](STAGE_05_DEFECTS.md).

## Observations, no change made

| Observation | Risk | Possible action |
|---|---|---|
| A `clientRequestId` used again for another variant or another change returns the first movement, as T7 says; it is not refused | A faulty client could believe it changed something. The application's dialog compares and says so | Refuse a mismatch with `422 idempotency_key_reused` (a contract change, owner's choice) |
| The quantity has no upper limit; only each change has | It would take more than 2,000 maximal additions to overflow, and the answer would be a 500 | A limit on the resulting quantity |
| The filter counts and the rows are read by separate commands | Under concurrent changes they can differ for a moment | None needed |
| Search covers product names and SKUs, not option names | "Rust" finds nothing unless it is in a name or SKU | Add if wanted |
