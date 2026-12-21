# Architecture Index

The technical design from Phase 03, written before implementation. The application has since been built: for diagrams **verified against the implemented code**, start with [DIAGRAMS.md](DIAGRAMS.md). Each topic has one authoritative document; the others link to it.

## Start here

0. [Architecture diagrams (verified against the implementation)](DIAGRAMS.md)
1. [System architecture](SYSTEM_ARCHITECTURE.md) — the whole picture, with diagrams
2. [State machines](STATE_MACHINES.md) — orders and payments
3. [Transaction strategy](../database/TRANSACTION_STRATEGY.md) — how data stays correct
4. [Implementation roadmap](../implementation/IMPLEMENTATION_ROADMAP.md) — what gets built, in what order

## By question

| Question | Document |
|---|---|
| Which versions, and are they compatible? | [Technology stack](TECHNOLOGY_STACK.md) |
| Is this machine ready? | [Environment audit](ENVIRONMENT_AUDIT.md) |
| Where does code go? | [Project structure](PROJECT_STRUCTURE.md) |
| How is the backend organised? | [Backend](BACKEND_ARCHITECTURE.md) |
| How is the Angular app organised? | [Frontend](FRONTEND_ARCHITECTURE.md) |
| How do the three languages work? | [Localization](LOCALIZATION_ARCHITECTURE.md) |
| What happens in each business flow? | [Workflows](BUSINESS_WORKFLOWS.md) |
| Why was it decided this way? | [Decision records](adr/README.md) |

## Database

[Overview and money rules](../database/DATABASE_ARCHITECTURE.md) · [schema.sql](../database/schema.sql) · [ERD](../database/ERD.md) · [data dictionary](../database/DATA_DICTIONARY.md) · [constraints](../database/DATABASE_CONSTRAINTS.md) · [indexes](../database/INDEXING_STRATEGY.md) · [transactions](../database/TRANSACTION_STRATEGY.md) · [migrations](../database/MIGRATION_STRATEGY.md) · [seed data](../database/SEED_DATA_PLAN.md)

## API

[Conventions](../api/API_ARCHITECTURE.md) · [endpoints](../api/API_ENDPOINTS.md) · [errors](../api/API_ERROR_CONTRACT.md) · [openapi.yaml](../api/openapi.yaml)

## Security

[Architecture](../security/SECURITY_ARCHITECTURE.md) · [authentication flows](../security/AUTHENTICATION_FLOWS.md) · [authorization matrix](../security/AUTHORIZATION_MATRIX.md) · [threat model](../security/THREAT_MODEL.md) · [test plan](../security/SECURITY_TEST_PLAN.md)

## Testing

[Strategy](../testing/TEST_STRATEGY.md) · [quality gates](../testing/QUALITY_GATES.md) · [traceability](../testing/REQUIREMENTS_TRACEABILITY.md)

## Generated files and checks

Edit the source, then run the command from the project root.

| Generated | Source | Command |
|---|---|---|
| `database/DATA_DICTIONARY.md` | `database/schema.sql` | `pwsh docs/database/tools/validate-schema.ps1 -Dump model.json` then `python docs/database/tools/make-data-dictionary.py model.json` |
| `api/openapi.yaml`, `api/API_ENDPOINTS.md`, the error table, the endpoint matrix | `api/tools/api_spec.py` | `python docs/api/tools/make-api-docs.py` then `pwsh docs/api/tools/validate-openapi.ps1` |
| `testing/REQUIREMENTS_TRACEABILITY.md` | `testing/tools/make-traceability.py` and the product documents | `python docs/testing/tools/make-traceability.py` |

These scripts use only tools already on the machine. None connects to a database.
