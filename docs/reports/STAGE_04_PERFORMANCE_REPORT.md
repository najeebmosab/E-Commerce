# Stage 04 performance report

2026-12-12. Method, figures and options: [performance findings, "Stage 04"](PERFORMANCE_FINDINGS.md#stage-04-2026-12-12-the-catalog).

| Target | Result |
|---|---|
| Read API p95 ≤ 500 ms | **Met**: 13 to 161 ms |
| Slowest SQL query ≤ 100 ms | **Met**: 88 ms at most |
| SQL commands per list request ≤ 5 | **Met** after S4-08 |
| Layout shift ≤ 0.1 | **Met**: 0.000 to 0.025 |
| Blocking time ≤ 300 ms | **Met** on the laptop: 37 to 158 ms |
| Initial JavaScript ≤ 300 KB compressed | **Met**: 102 KB |
| Administration code downloaded by shoppers: none | **Met** (only the menu list) |
| Largest paint ≤ 2.5 s, list and detail | **Not met**: 4.39 to 4.49 s and 4.02 to 4.14 s (PF-003) |

The target was not changed. PF-003 needs an owner decision before public release.
