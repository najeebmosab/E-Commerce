# Documentation Map

The repository keeps two kinds of documents. **Public-facing documentation** explains the project to a reader. **Internal engineering records** are the working history of how it was built and verified; they are kept as evidence, not as a tutorial, and are not rewritten after the fact (a later correction is added as a note or a new document).

If you are new, read in this order: [README](../README.md) → [architecture diagrams](architecture/DIAGRAMS.md) → [known limitations](../KNOWN_ISSUES.md).

## Public-facing documentation

| Topic | Documents |
|---|---|
| Overview and setup | [README](../README.md), [CONTRIBUTING](../CONTRIBUTING.md), [SECURITY](../SECURITY.md), [LICENSE](../LICENSE), [THIRD_PARTY_NOTICES](../THIRD_PARTY_NOTICES.md) |
| Product | [product/](product/): scope, functional requirements, business rules, acceptance criteria, page inventory, out of scope |
| Architecture | [architecture/DIAGRAMS.md](architecture/DIAGRAMS.md) (verified against the code), [architecture/](architecture/) (system, backend, frontend, localization, workflows, state machines, technology stack), [ADRs](architecture/adr/README.md) |
| Database | [database/](database/): architecture, ERD, data dictionary, constraints, indexing, transactions, migrations, `schema.sql` |
| API | [api/](api/): endpoints, error contract, `openapi.yaml` (the design contract; the running API describes itself at `/openapi/v1.json` in development) |
| Security | [security/](security/): architecture, authentication flows, authorization matrix, threat model, test plan, exceptions and dependency overrides |
| Testing and quality | [testing/](testing/): strategy, quality gates, requirements traceability, [CI pipeline](testing/CI_PIPELINE.md) |
| Performance | [performance/PERFORMANCE_AUDIT.md](performance/PERFORMANCE_AUDIT.md) (with the method and its limits), [reports/PERFORMANCE_FINDINGS.md](reports/PERFORMANCE_FINDINGS.md) |
| Limitations | [KNOWN_ISSUES.md](../KNOWN_ISSUES.md), [reports/STAGE_09_PORTFOLIO_READINESS.md](reports/STAGE_09_PORTFOLIO_READINESS.md) |
| Pictures | [screenshots/](screenshots/README.md) (implemented application, synthetic data); [visual-showcase/](visual-showcase/README.md) (every page by language and theme); [design/](design/) (**prototypes**, not the application) |
| Using and understanding the shop | [user-guide/](user-guide/README.md); [business-workflows/](business-workflows/README.md) (purchasing, fulfilment, inventory, coupons, customers, refunds, and [how the synthetic year was generated](business-workflows/BUSINESS_SIMULATION.md)) |

## Internal engineering records (kept as evidence)

| Location | What it is | Publication review (2026-12-21) |
|---|---|---|
| [reports/](reports/) (about 70 reports plus screenshots) | Per-stage implementation, review, security, test, visual and closure reports, and the full-project audit in [reports/audit/](reports/audit/) | Reviewed for secrets and personal data: none found (Gitleaks over the whole history, plus text searches for e-mail addresses, personal paths and machine names). Contains development-time screenshots of invented data. Preserved unchanged |
| [performance/raw/](performance/raw/), [performance/charts/](performance/charts/) | Raw measurement output and charts behind the performance audit | Numbers, timings and environment descriptions only. No credentials. Preserved unchanged |
| [implementation/](implementation/) | Stage plans and the roadmap | Preserved unchanged |
| [design/](design/) | Visual explorations, concepts and the final design prototype (static HTML, design system, component catalog) | Prototype data is invented; its demo sign-in uses a reserved `example` address. Preserved unchanged |
| [handoff/](handoff/) | Hand-off notes and the Phase 06 publication plan and gate reports | Process documents for the maintainer |
| [../DECISIONS.md](../DECISIONS.md), [../PROJECT_STATUS.md](../PROJECT_STATUS.md), [../NEXT_TASKS.md](../NEXT_TASKS.md) | Decision log, current status and task list | The decision log is a useful public record of trade-offs |

Notes for readers of the internal records:
- **Stage and phase numbers are historical.** Early documents describe the *design* and may differ from the final code; when they differ, [architecture/DIAGRAMS.md](architecture/DIAGRAMS.md) and the source code are authoritative (it lists the differences it found).
- Documents written before 2026-12-21 may say "nothing pushed" or "nothing published". That was true when they were written.
- Performance figures are from one development laptop and are not production figures.
