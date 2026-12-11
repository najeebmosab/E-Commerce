# Authentication Flows

Parameters (lifetimes, cookie, claims) are in [SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md#tokens-and-sessions).

## Sign-in

```mermaid
sequenceDiagram
    participant B as Browser
    participant API
    participant DB
    B->>API: POST /auth/login {email, password}, X-CSRF
    API->>API: rate limit (IP + e-mail)
    API->>DB: find user
    alt unknown, locked or wrong password
        API->>DB: count failure (if the user exists)
        API-->>B: 401 invalid_credentials
    else correct but deactivated
        API-->>B: 403 account_deactivated
    else correct
        API->>DB: reset failures, create session + refresh token hash
        API-->>B: 200 {accessToken, user} + Set-Cookie
    end
```

For unknown e-mails a dummy password hash is verified, so the timing is similar.

## Session restoration (page load)

1. App starts with no token.
2. `POST /auth/refresh` with the cookie.
3. 200 → keep the access token in memory, set the user, then render the requested route.
4. 401 → continue as guest. A protected route redirects to `/sign-in?returnUrl=…`.

## Calling the API

1. Interceptor adds the access token.
2. On `401`, ask the refresh coordinator for a new token (one refresh shared by all waiting requests), then retry the request **once**.
3. If refresh fails, clear the session, tell other tabs, go to sign-in.

Order placement is safe to retry because it carries an idempotency key.

## Rotation and reuse detection

Each refresh consumes the presented token (`UPDATE … WHERE ConsumedAtUtc IS NULL`) and issues a successor in the same session.

| Presented token | Response |
|---|---|
| Unconsumed, unexpired, session valid | New pair |
| Consumed less than 10 s ago | `409 refresh_superseded`; nothing issued, nothing revoked. The browser already has the successor cookie and retries once |
| Consumed 10 s ago or more | **Theft assumed:** revoke the session (`TokenReuse`), log a security event, `401` |
| Unknown | `401` |

The browser avoids parallel refreshes with the Web Locks API; the 10-second window only covers the cases that slip through.

## Sign-out

Revoke the session, expire the cookie, clear memory, broadcast to other tabs. Other devices stay signed in.

## Change password

Requires the current password. On success: new security stamp, all **other** sessions revoked (`PasswordChanged`).

## Password recovery

1. `POST /auth/forgot-password` → always `202`.
2. If the account exists and is active, generate an Identity reset token (single use, **1 hour**) and e-mail a link to `/reset-password?email=…&token=…`. The work happens after the response, so timing does not reveal existence.
3. `POST /auth/reset-password` → set the password, which changes the security stamp and so voids the token; revoke **all** sessions (`PasswordReset`).

Identity's token is signed and not stored in the database. This satisfies "single use, expiring" (BR-USR-02) without persisting it. The reset page sends `Referrer-Policy: no-referrer` and removes the token from the address bar after reading it.

## Deactivation

T10 sets the user inactive and revokes all sessions. The next request with an old access token fails the session check; refresh fails; sign-in answers `account_deactivated`. Reactivation does not restore old sessions.
