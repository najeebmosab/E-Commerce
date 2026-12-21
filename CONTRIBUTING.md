# Contributing

Thank you for your interest. This is a **portfolio project** with a single maintainer, so contributions are welcome but are handled on a best-effort basis, and a change may be declined if it conflicts with the project's recorded scope ([out of scope](docs/product/OUT_OF_SCOPE.md), [DECISIONS.md](DECISIONS.md)).

## Before you start

- Open an issue first for anything bigger than a typo or a small fix, so the direction can be agreed.
- Read the [README](README.md) (setup and tests), the [architecture diagrams](docs/architecture/DIAGRAMS.md) and the [known limitations](KNOWN_ISSUES.md).
- By contributing you agree that your contribution is licensed under the [MIT licence](LICENSE).
- Security problems: follow [SECURITY.md](SECURITY.md), not a public issue.

## Setup

Follow **Local installation** in the [README](README.md#local-installation): .NET SDK 10, Node.js 24 (or 22.12+), PowerShell 7 and a local SQL Server. Use your own local database; never point tests or tools at a database that holds data you care about.

## Rules that protect the design

1. **The server is authoritative.** Never take a price, total, stock level or permission from the browser. Checkout, stock and coupon rules stay inside the existing transactions and writers (see [DIAGRAMS.md §5](docs/architecture/DIAGRAMS.md#5-checkout-and-inventory-consistency)).
2. **Keep the dependency direction:** Domain depends on nothing; Application on Domain; Infrastructure and Api on both. `ArchitectureTests` fails otherwise.
3. **Authorization on every endpoint**, with ownership checks for customer data, and a test that proves another customer gets "not found".
4. **No secrets, ever.** Use user secrets or environment variables. Do not commit `.env` files, keys, tokens, real e-mail addresses or real personal data; screenshots and fixtures must use invented data.
5. **No unexplained new dependencies.** Say why a package is needed, pin it (lock files are committed and restored with `--locked-mode` and `npm ci`), and update [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and its licence class.
6. **Text for people lives in the translation files**, in English, Arabic and Hebrew, and layouts use logical (start/end) CSS so right-to-left keeps working.
7. **Do not weaken a security control or a test to make a number look better** (for example, the password-hashing cost is deliberately not reduced for benchmarks, DEC-057).
8. **Tests never touch a development database.** Integration and end-to-end tests create and drop their own `ECommerce_Test_*` databases; performance tools refuse to run against anything else.

## Making a change

```powershell
git switch -c my-change
# edit, then run the checks that apply:
dotnet build backend/ECommerce.sln
dotnet test --solution backend/ECommerce.sln        # run from backend/
npm --prefix frontend run lint
npm --prefix frontend test
./test.ps1                                          # everything, one step at a time (needs SQL Server)
```

- Code style is set by [`.editorconfig`](.editorconfig) (file-scoped namespaces, UTF-8, line endings per `.gitattributes`). The Angular lint must be clean.
- Add or update tests with the change: unit tests for rules, integration tests for anything touching the database, Playwright for user journeys. A bug fix starts with a test that fails.
- Update the documentation the change touches (API reference, [DIAGRAMS.md](docs/architecture/DIAGRAMS.md), the README) and add a line to [DECISIONS.md](DECISIONS.md) if you make a design decision.
- Keep claims honest: write what was measured, on what, and what was not tested. Do not claim production readiness.

## Continuous integration

Pull requests run the checks in [docs/testing/CI_PIPELINE.md](docs/testing/CI_PIPELINE.md): backend build and tests, frontend lint, tests and build, `npm audit`, the dependency-override policy and a secret scan. Changing a pinned npm override also means editing the approved list in `.github/scripts/check-overrides.mjs`, in the same pull request, with the reason.

## Commits and pull requests

- Small, focused commits with a message that says *why*. Use the imperative mood ("Fix stock check on cancelled orders").
- Open the pull request against `main` and describe what changed, how you tested it, and anything you could not verify. Screenshots are welcome if they use invented data.
- Please do not rewrite shared history (no force-push to `main`).

## Conduct

Be respectful and constructive. Assume good faith, keep discussion about the work, and do not post other people's private information.
