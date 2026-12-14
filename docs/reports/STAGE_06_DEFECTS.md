# Stage 06 defect register

Defects found while building and testing Stage 06. Mistakes in a test itself are in the [test report](STAGE_06_TEST_REPORT.md#test-corrections-made).

| ID | Found in | Severity | Defect | Fix | Verified by |
|---|---|---|---|---|---|
| S6-01 | axe, Hebrew | Medium | The spoken name of address and remove buttons did not contain their visible text | Names begin with the visible word, in all three languages | `cart-languages.spec.ts` |
| S6-02 | Visual review | Low | In Hebrew and Arabic the street line read "3 ,HaNamal 12" | Street and building are isolated together | Screenshots |
| S6-03 | Visual review | Low | On a phone the page showed through a gap under the buy bar | The bar reaches under the tab bar | `cart-languages.spec.ts` |
| S6-04 | Code review | Medium | `[null]` in a cart request answered 500, also on the anonymous preview | Refused as `validation_failed` | `CartTests` |
| S6-05 | `reflow.spec.ts` | Medium | At 200% text on 320 px a three-digit price stuck out of its product card (product grid of an earlier stage, shown by this stage's data) | The grid drops to one column when two do not fit | `reflow.spec.ts` |

No open defect is known. Observations without a change are in the [security review](STAGE_06_SECURITY_REVIEW_REPORT.md#observations-not-changed); one minor visual one: the profile tab shows the name both as text and in the edit field.
