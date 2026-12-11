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

If a target proves unrealistic, the change and the reason are recorded; a target is not silently relaxed.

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

## Gate at the end of every implementation stage

1. Build with warnings as errors; lint clean.
2. All tests pass, including earlier stages'.
3. Stage's acceptance criteria demonstrated.
4. Stage's security checks pass; dependency audit clean.
5. Documentation and `openapi.yaml` match the code.
6. Owner review.
