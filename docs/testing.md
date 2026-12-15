# Verification report

Run on December 15, 2026 on macOS arm64, Node 26.5.0, npm 11.17.0, MongoDB 8.2.6 and headless Chrome. These results apply to local execution.

## Reproduce

1. Run `npm ci` and `npm run setup` in the repository root. The first database launch may need access to MongoDB binary downloads.
2. Run `npm test`. The server suite creates its own replica sets and injects the test URI directly. It does not use the application database or the configured SMTP account. One test uses its own temporary directory across two MongoDB launches. Frontend tests use jsdom and a mocked API.
3. Run `npm run lint` and `npm run build`. Use `npx prettier --check .` to check formatting.
4. Run `npm run demo`, then `npm run smoke` in a second terminal. The script requires Google Chrome or another installed Playwright channel via BROWSER_CHANNEL. It checks the demo marker before registering an account, runs the browser walkthrough and refreshes the six PNGs in docs/screenshots. Keep the default localhost ports and origin for this check.

## Expected and observed

| Area                           | Expected result                                                                                                                                               | Observed                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Registration, login and logout | Valid session cookie, duplicate 409, invalid credentials 401, revoked old token, hidden hash                                                                  | Passed                                                                                 |
| Protected writes and isolation | Reject missing CSRF header or origin, unauthenticated reads, foreign edits, checks, notes and statistics                                                      | Passed                                                                                 |
| Input and SSRF checks          | Reject bad schemes, credentials, unusual ports, unapproved hosts, private IPv4 and IPv6 targets, mixed DNS results and invalid IDs                            | Passed with injected DNS answers                                                       |
| Monitor lifecycle              | Pending creation, partial update preserves interval, pause blocks work, resume runs without browser, archive preserves incidents                              | Passed                                                                                 |
| HTTP fixture                   | Record 200, unexpected 302 and 503, stop on timeout and excess body size, do not follow redirects or store body                                               | Passed on real loopback HTTP connections with a test-only adapter                      |
| Incidents                      | Reset after transient error, open at three, retain one record, acknowledge once, store note, resolve automatically with exact elapsed duration                | Passed                                                                                 |
| Email                          | Exactly one message per transition, disabled preferences suppress mail, missing or broken SMTP yields SKIPPED or FAILED                                       | Passed with Nodemailer and local SMTP receiver or injected failure                     |
| Reports                        | Empty uptime and latency are null. Completed checks determine uptime. Failed latency is excluded. Trend totals reconcile                                      | Passed                                                                                 |
| Scheduling                     | Reject simultaneous work on one monitor. Limit manual requests. Preserve data and process overdue work across MongoDB and engine restart. Change TTL duration | Passed                                                                                 |
| React                          | Reject invalid credentials format, show empty dashboard, handle API outage and unauthorized navigation, validate and submit monitor defaults                  | 5 passed                                                                               |
| Chrome                         | Register on mobile, record three failures, acknowledge, add a note, edit for recovery, inspect reports, pause, resume, delete, log out and log back in        | Passed at 390×844 and 1440×928 across the workflow. No page overflow at capture points |
| Build and static checks        | ESLint exits successfully and Vite generates client/dist                                                                                                      | Passed                                                                                 |

**Vitest total** — 58 server tests and 5 React tests passed. The Chrome workflow runs separately. The integration scenario in app.test.js is ordered and shares its temporary account and fixtures. Run that file as a whole.

## Problems found and fixed

- Partial Zod updates supplied defaults for omitted keys. The edit controller now applies only keys present in the request. An interval-preservation test guards this behavior.
- The original font stylesheet path did not exist. The app imports the bundled Inter index.
- Different Vite majors in the client and plugins caused React refresh errors in development. The lockfile now resolves a single Vite 8 version.
- The shared backend NODE_ENV caused React development code to enter the client build. Vite now reads only the API URL and proxy port from the root file. Route and dialog splitting reduced the initial minified bundle to about 334 kB.
- The monitor detail page attempted to refresh a deleted record. It now skips that fetch. The smoke assertion checks for preserved incident history after logging back in.
- Automatic Mongoose collection initialization failed during reconnect. Startup now creates indexes explicitly after establishing the connection. The restart test reopens a temporary replica set and verifies both history and the changed retention index.

- A subsequent run exposed a race between MongoDB startup and forced replica set reconfiguration in the local helper. The persistent launcher now reuses the stored configuration and waits for a writable primary. The isolated restart scenario passed three consecutive standalone runs after the change.

## Boundaries of the audit

The browser run covers representative screens. It is not an exhaustive cross-browser, accessibility or load test. The local HTTP fixture bypasses only the destination resolver. Real DNS and TLS for a user-approved public domain, Atlas connectivity, a hosted reverse proxy, third-party SMTP acceptance and actual inbox receipt are still deployment checks. TTL configuration was checked without waiting for asynchronous expiry. Multiple API replicas are unsupported. Code0 evidence must be collected by the applicant.
