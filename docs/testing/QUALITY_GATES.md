# Quality Gates and Targets

The owner approved these numbers as **initial engineering acceptance criteria** (DEC-038, DEC-050). They are targets, not measured results; measurements and their limits are reported as the features are built.

## Measurement environment

| Item | Value |
|---|---|
| Machine | The development laptop: i5-8250U, 8 GB RAM, Windows 11, SQL Server 2022 Developer on the same machine |
| Build | Release backend, production Angular build served by the API |
| Dataset | Deterministic: 500 products, 1,500 variants, 200 customers, 2,000 orders ([seed plan](../database/SEED_DATA_PLAN.md)) |
| API method | A script sends 200 requests per endpoint after 20 warm-up requests, 10 concurrent; report p50 and p95 |
| Frontend method | Lighthouse in Chrome DevTools, mobile preset (simulated slow 4G, 4× CPU), cold cache, median of 3 runs |
| Limitations | One machine running client, server and database; loopback network; no real users or devices. Results compare builds on this machine; they are not production capacity figures |

## Performance targets

| Measure | Target | Why this number |
|---|---|---|
| Read API, p95 | ≤ 500 ms | The figure in AC-NFR-16; comfortable for this data size |
| Order placement, p95 | ≤ 800 ms | A multi-statement transaction; still feels immediate |
| Sign-in, p95 | ≤ 800 ms | Password hashing is deliberately slow |
| SQL: slowest single query, p95 | ≤ 100 ms | At this data size a slower query means a missing index |
| SQL commands per list request | ≤ 5, independent of page size | Detects N+1 queries |
| Largest Contentful Paint, product list and detail | ≤ 2.5 s | AC-NFR-16; the "good" threshold of Core Web Vitals |
| Cumulative Layout Shift | ≤ 0.1 | "Good" threshold |
| Total Blocking Time (lab stand-in for INP) | ≤ 300 ms | INP cannot be measured without real interaction data |
| Initial JavaScript for the storefront, compressed | ≤ 300 KB | Keeps the LCP target reachable on slow 4G with ng-bootstrap components imported only where used |
| Admin code downloaded by a shopper | 0 bytes | Lazy loading works |

If a target proves unrealistic, the change and the reason are recorded; a target is not silently relaxed. What has been measured and what is not met: [performance findings](../reports/PERFORMANCE_FINDINGS.md).

## Accessibility (target: WCAG 2.2 AA, not a certification)

| Check | Gate |
|---|---|
| axe scan of every page, light and dark, English and Arabic | 0 serious or critical violations |
| Keyboard only | Checkout and product management completable (AC-NFR-09) |
| Manual: focus order and visibility, labels, contrast, 200% text, reduced motion | Checklist passed |
| Screen reader smoke test with NVDA or Narrator on checkout | Done once; findings recorded |

## Responsive

All 16 page groups at 320, 390, 430, 768, 1024, 1440, 1920 and 3840 px: no horizontal page scrolling, no hidden function (AC-NFR-08). Automated.

## Testing

| Measure | Gate |
|---|---|
| All tests | Pass; no skipped test without a written reason |
| Domain line coverage | ≥ 90% |
| Application line coverage | ≥ 80% (through unit and integration tests) |
| Frontend `core` and `shared` coverage | ≥ 70% |
| Critical flows | Every one of WF-01 to WF-17 has at least one passing automated test of its success path and its main failure path |
| Every endpoint | At least one success test; all cells of the authorization matrix |
| Concurrency tests | 20 consecutive passes |

Coverage is a floor for noticing gaps, not a goal in itself.

## Security

| Gate | Threshold |
|---|---|
| Security tests ([plan](../security/SECURITY_TEST_PLAN.md)) | All applicable pass |
| Dependency audit | No unresolved high or critical |
| Licence check | No dependency outside MIT, Apache-2.0, BSD, ISC, MPL-2.0, OFL without approval |
| Secret scan | No findings |

Current approvals: licences outside the list, DEC-054 ([obligations](../../THIRD_PARTY_NOTICES.md)); one temporary exception to the dependency audit, [SE-001](../security/SECURITY_EXCEPTIONS.md) (DEC-055).

## Gate at the end of every implementation stage

1. Build with warnings as errors; lint clean.
2. All tests pass, including earlier stages'.
3. Stage's acceptance criteria demonstrated.
4. Stage's security checks pass; dependency audit clean.
5. Documentation and `openapi.yaml` match the code.
6. Owner review.

At each closure, every open [security exception](../security/SECURITY_EXCEPTIONS.md) is reviewed and its entry updated.

Stage 03 also has its own gates, G01 to G25, in its [test report](../reports/STAGE_03_TEST_REPORT.md#quality-gates).

## Deferred verification

Not done yet, and not required to close Stages 01 and 02: none of these is among their acceptance criteria or the stage gate above. Reviewed at the closure of Stage 02 (2026-12-11).

| ID | Item | Why not now | Risk | Stage | Verification required | Blocks public release |
|---|---|---|---|---|---|---|
| DV-01 | Native review of Arabic and Hebrew text | Needs a native speaker | Awkward or wrong wording | 09 | A native speaker of each reads every interface string and e-mail | Yes |
| DV-02 | Screen reader | The gate is a smoke test on checkout, which does not exist yet; needs a person | Content unusable with assistive technology despite passing automated scans | 07, repeated in 09 | NVDA or Narrator through checkout; findings recorded and serious ones fixed | Yes |
| DV-03 | Test coverage floors (**measured in Stage 09, floors met**: Domain 96.7, Application 99.3, frontend core 87.5 and shared 95.7, all statement or line %) | `coverlet.MTP` for .NET and Vitest v8 for the frontend were already installed | Untested code goes unnoticed | Tool in 04, floors checked in 09 | Domain ≥ 90%, Application ≥ 80%, frontend `core` and `shared` ≥ 70% | Yes |
| DV-04 | Real devices | None available (known limitation, DEC-027) | Touch, on-screen keyboard or safe-area defects | 09 | Smoke test on one Android phone and one iPhone | Yes |
| DV-05 | Browsers other than Chromium (**partly done in Stage 09**: Firefox 59 of 60 smoke tests pass; WebKit 44 of 60 over an HTTPS development server, the rest being the local test environment, and one real WebKit-only defect found and fixed (D9-04); WebKit over a trusted certificate or a real Safari remains open, see the Stage 09 test report) | Chromium is the full-suite browser (known limitation, DEC-027) | Layout or session defects in Firefox or Safari | 09 | Browser suite on Firefox and WebKit | Yes |
| DV-06 | A reload that interrupts a token refresh can force a new sign-in (O-005) | Consequence of rotating refresh tokens; no data or access is exposed | Rare, unexpected sign-in page | 09 | Decide whether the 10-second window should change; the reuse tests must still pass | No |

Also required before public release: [SE-001](../security/SECURITY_EXCEPTIONS.md) resolved or re-decided, [PF-001 and PF-002](../reports/PERFORMANCE_FINDINGS.md) measured on the deployment environment, and the deployment items in [NEXT_TASKS.md](../../NEXT_TASKS.md#before-deployment).
