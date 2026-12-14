# Stage 04 security report

2026-12-12, revision `5236c28`. A self-review and automated tests by the implementing agent, not an independent assessment.

## Upload path

| Control | How | Tested |
|---|---|---|
| Only administrators | Authorisation runs before the body is read | Authorisation matrix, `Only_an_administrator_can_upload` |
| Size | 5 MB, its own request limit; 413 | 5 MB + 1 byte and 7 MB refused (SEC-15) |
| Type | Name, declared type, first bytes and decoder must agree; JPEG, PNG, WebP only | SVG, renamed file, GIF, mismatches refused |
| Pixel bombs | Dimensions read from the header before decoding; 25 megapixels | 30,000 x 30,000 and 5,001 x 5,000 refused |
| Truncated or malformed | The decoder must report a complete picture | Truncated PNG, JPEG, WebP and header-only files refused |
| Metadata and appended content | Re-encoded to WebP from pixels | Camera metadata and an appended script absent from the stored file |
| Memory | One decode at a time; 20 uploads a minute per administrator | Parallel uploads keep the limit and one primary |
| Storage names | Server-made, fixed pattern; read and delete accept only that pattern | Traversal strings answer 404 (SEC-16) |

## Elsewhere

- Every administration endpoint requires the Admin role; the matrix test covers each one. Public endpoints return published products with an active variant only.
- Queries are parameterised by EF Core. The one raw statement (the catalog lock) takes no input.
- Unknown JSON members are refused; changes carry a version and conflicts answer 409.
- Product text is shown as text: markup in a name does not run, and the API sends `script-src 'self'` and `nosniff` (SEC-19, the catalog part; no e-mail carries catalog text).
- No `innerHTML` or sanitiser bypass in the application code.
- Secret scan of the Stage 04 changes and tracked files: no findings.

## Dependencies

| Check | Result |
|---|---|
| NuGet, including transitive | No vulnerable package |
| npm, production dependencies | 0 |
| npm, all | 18: 1 high and 17 moderate, all in build tools; the same as at Stage 03 |
| `e2e/` | 0 |
| PrimeNG | Absent |

**SE-001 is still open and not fixed** (`tar` 7.5.24 through the Angular CLI, development only). Reviewed at this stage; entry updated.

SkiaSharp decodes untrusted files with native code. It is the newest approved version and audits clean, but a flaw in the decoder would run with the API's rights: keep it current, and review on every closure.

## Observations, no change made

| Observation | Risk | Possible action |
|---|---|---|
| A picture is served to anyone who has its address, also for a draft or archived product | Addresses are random and only administrators see those of drafts; an archived product's were public before | Check the product's state when serving, at the cost of caching |
| The general limit of 300 requests a minute per address also counts pictures | Many visitors behind one address, or fast browsing, could meet 429 | **Changed 2026-12-14** (DEC-071): pictures have their own limit of 1,200 a minute. Set both for the deployment |
| A picture file is left behind if the process stops between saving it and the database commit | Unused disk space only | Periodic clean-up |
| The image dialog, closed while uploading, lets the upload finish; the list shows it at the next reload | Cosmetic | Disable closing while uploading |
