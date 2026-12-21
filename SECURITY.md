# Security Policy

This repository is a **portfolio demonstration**, not a deployed or supported product. Nobody is running it in production on the author's behalf, and the sandbox payment and e-mail are simulated. Security reports are still welcome: they are part of how the project is judged, and a real mistake in the code is worth knowing about.

## Supported versions

Only the latest commit of the `main` branch is looked at. There are no releases and no backports.

## Reporting a vulnerability

Please **do not put exploit details in a public issue.**

1. **Preferred:** use GitHub's private vulnerability reporting for this repository (the *Security* tab, then *Report a vulnerability*), when it is enabled.
2. **Otherwise:** open a public issue that says only that you have a security finding, with no technical details, and ask for a private way to share it. The owner will reply there.

A useful report has: what you found, the file or endpoint, steps to reproduce on a local copy, and what you think the impact is. Please test only against **your own local copy** of the project, never against someone else's deployment, and do not access, change or delete data that is not yours.

This is a one-person portfolio project. There is **no service-level agreement and no bug bounty**. The goal is to acknowledge a report within about a week and to fix confirmed problems or record them in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## What is in scope

The code in this repository: the ASP.NET Core API, the Angular application, the database migrations and the test and tool scripts. Especially welcome: authentication and session handling, authorization and ownership checks, checkout and inventory integrity, the payment-notification endpoint, upload handling, and anything that exposes a secret.

## Out of scope

- Findings that need an already-compromised machine or administrator account.
- The sandbox payment simulator behaving like a simulator (it is development-only and refuses to start in Production).
- Denial of service by raw volume against a local development server.
- Social engineering, physical attacks and third-party services.
- Dependency advisories that are already recorded as accepted: [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and [DEPENDENCY_OVERRIDES.md](docs/security/DEPENDENCY_OVERRIDES.md). A *new* advisory is welcome.

## What the project already does

Salted PBKDF2 password hashing, account lockout, short-lived access tokens, rotating refresh tokens with reuse detection in an `HttpOnly` `SameSite=Strict` cookie, CSRF and origin checks, server-side authorization and ownership checks on every endpoint, rate limits, a Content-Security-Policy without inline script, checked and re-encoded uploads, HMAC-signed and replay-protected payment notifications, and an audit trail of administrator actions. See the [security architecture](docs/security/SECURITY_ARCHITECTURE.md), the [threat model](docs/security/THREAT_MODEL.md) and the [authorization matrix](docs/security/AUTHORIZATION_MATRIX.md).

## What it does not claim

It has had no external penetration test, no screen-reader or real-device testing, and it has never been deployed. The known limits are listed in [KNOWN_ISSUES.md](KNOWN_ISSUES.md). **Do not use this code to process real payments or real customer data without a full independent security review.**

## Secrets

There are no secrets in the repository or its history (scanned with Gitleaks; see the [Gate 1 report](docs/handoff/PHASE_06_GATE_1_REPORT.md)). Signing keys, the payment-gateway secret and the connection string are supplied through user secrets or environment variables and must never be committed. If you find one, report it as above.
