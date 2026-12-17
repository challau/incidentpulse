# Verification report

Updated on December 17, 2026 on macOS arm64, Node 26.5.0, npm 11.17.0, MongoDB 8.2.6 and headless Chrome. These results apply to local execution.

## Reproduce

1. Run `npm ci` and `npm run setup` in the repository root. The first database launch may need access to MongoDB binary downloads.
2. Run `npm test`. The server suite creates its own replica sets and injects the test URI directly. It does not use the application database or the configured SMTP account. One test uses its own temporary directory across two MongoDB launches. Frontend tests use jsdom, stubbed API calls and Axios adapters.
3. Run `npm run lint` and `npm run build`. Use `npx prettier --check .` to check formatting.
4. Run `npm run demo`, then `npm run smoke -- --controls` in a second terminal. The script requires Google Chrome or another installed Playwright channel via BROWSER_CHANNEL. It checks the demo marker before registering an account, runs the browser walkthrough and checks for page overflow. The `--controls` option adds a separate account for navigation, form focus, row actions, preferences and pagination. Use a fresh demo instance for repeat runs to avoid API rate limits. Pass `npm run smoke -- --controls --screenshots` to capture the overview preview and six PNGs in docs/screenshots. The default app origin is http://localhost:5173. If those ports are occupied, use a separate checkout with `PORT=4104 CLIENT_URL=http://localhost:5184 npm run demo` and `CLIENT_URL=http://localhost:5184 npm run smoke -- --controls`.

## Expected and observed

| Area                           | Expected result                                                                                                                                                       | Observed                                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Registration, login and logout | Cookie handling, duplicate 409, invalid credentials 401, revocation on logout and password change, late responses, hidden hash                                        | Passed                                                                                               |
| Protected writes and isolation | Reject missing CSRF header or origin, unauthenticated reads, foreign edits, checks, notes and statistics                                                              | Passed                                                                                               |
| Input and SSRF checks          | Reject bad schemes, credentials, unusual ports, unapproved hosts, private IPv4 and IPv6 targets, mixed DNS results and invalid IDs                                    | Passed with injected DNS answers                                                                     |
| Monitor lifecycle              | Pending creation, partial updates preserve custom values and cadence, pause blocks work, resume runs without browser, archive preserves incidents                     | Passed                                                                                               |
| HTTP fixture                   | Record 200, unexpected 302 and 503, stop on timeout and excess body size, do not follow redirects or store body                                                       | Passed on real loopback HTTP connections with a test-only adapter                                    |
| Incidents                      | Reset after transient error, roll back on queue failure, open once at three, acknowledge once, store note, resolve automatically with exact elapsed duration          | Passed                                                                                               |
| Email                          | Exactly one message per transition, disabled preferences suppress mail, missing or broken SMTP yields SKIPPED or FAILED                                               | Passed with Nodemailer and local SMTP receiver or injected failure                                   |
| Reports                        | Empty uptime and latency are null. Completed checks determine uptime. Failed latency is excluded. Trend totals reconcile. Downtime is clipped at both boundaries      | Passed                                                                                               |
| Scheduling                     | Reject overlaps, respect slot limits, preserve cadence on manual checks and restart overdue work without backfill. Change TTL duration                                | Passed                                                                                               |
| React and Axios                | Validate forms, preserve a profile draft and list filters, reject malformed responses, handle late session checks and expired requests                                | 14 passed                                                                                            |
| Chrome                         | Register on mobile, record three failures, filter, acknowledge, add a note, recover, inspect analytics, pause, resume, delete, change name and password, sign back in | Passed on Chrome. The recovered monitor showed 25% uptime after one success in four checks.          |
| Extended controls              | Check navigation, password visibility, modal focus, filtering, row menus, pagination, profile preferences and sign-out                                                | Passed. No page overflow at the checked viewport sizes of 320, 390, 820, 1024, 1360 and 1440 pixels. |
| Build and static checks        | ESLint exits successfully and Vite generates client/dist                                                                                                              | Passed                                                                                               |

**Vitest total** — 70 server tests and 14 client tests passed in the workspace and again after a clean installation in a temporary copy. The Chrome workflow runs separately. The integration scenario in app.test.js is ordered and shares its temporary account and fixtures. Run that file as a whole.

## Problems found and fixed

- The dashboard now distinguishes incidents detected inside the range from older incidents that are still active. Tests also cover retrying a failed request and returning to a valid page after deletion. Form errors are associated with their inputs and the browser verifies initial focus in create and delete dialogs.

- Partial Zod updates supplied defaults for omitted keys. Creation defaults now live separately from the partial update schema. A test preserves all four customized settings on rename.
- The original font stylesheet path did not exist. The app imports the bundled Inter index.
- Different Vite majors in the client and plugins caused React refresh errors in development. The lockfile now resolves a single Vite 8 version.
- The shared backend NODE_ENV caused React development code to enter the client build. Vite now reads only the API URL and proxy port from the root file. Route and dialog splitting reduced the initial minified bundle to about 335 kB.
- The monitor detail page attempted to refresh a deleted record. It now skips that fetch. The smoke assertion checks for preserved incident history after logging back in.
- Automatic Mongoose collection initialization failed during reconnect. Startup now creates indexes explicitly after establishing the connection. The restart test reopens a temporary replica set and verifies both history and the changed retention index.
- A subsequent run exposed a race between MongoDB startup and forced replica set reconfiguration in the local helper. The persistent launcher now reuses the stored configuration and waits for a writable primary. The isolated restart scenario passed three consecutive standalone runs after the change.
- The local launcher could report success after Vite failed to start. A controlled port conflict now returns exit code 1. After releasing the port, the demo restarted on the same ports and the Chrome workflow passed.

The [assessment review](assessment-review.md) details the regression tests added during the December 15 review. The review also ran `npm ls --all`, `npm audit`, `git diff --check` and Prettier. An isolated `npm ci --omit=dev` confirmed that the API and mailer could be constructed with production dependencies alone. That check opened no database connection.

## Boundaries of the audit

The browser run covers representative screens. It is not an exhaustive cross-browser, accessibility or load test. The local HTTP fixture bypasses only the destination resolver. Real DNS and TLS for a user-approved public domain, Atlas connectivity, a hosted reverse proxy, third-party SMTP acceptance and actual inbox receipt are still deployment checks. TTL configuration was checked without waiting for asynchronous expiry. Multiple API replicas are unsupported.
