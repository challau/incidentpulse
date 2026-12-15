# IncidentPulse

**Monitor Websites. Detect Failures. Manage Incidents.**

Developers can miss outages when they check deployed services by hand. IncidentPulse runs scheduled HTTP checks from a Node server, saves the results in MongoDB and opens one incident after three consecutive failures. The next successful check closes it. The browser can be closed the entire time.

![Overview after a controlled failure and recovery](docs/screenshots/dashboard.png)

The screenshots come from the local fixture. The displayed availability is calculated from completed requests. A short run only fills one chart interval.

## Try it locally

Use Node.js 22.13+ (a current LTS is recommended), npm and Git. This repository is an npm workspace. Run the following from its root.

```sh
npm ci
npm run setup
npm run demo
```

Open [localhost:5173](http://localhost:5173), register a disposable account and add a monitor. Demo mode uses a real one-member MongoDB replica set and a fixed local HTTP fixture. The first run may download MongoDB 8.2.6. There is no Atlas account or SMTP requirement for this mode.

- Use the prefilled `https://demo.test/health` and set the expected code to **201**. The fixture returns **200**.
- Wait for the first failure, then run **Check now** twice. Check the failure count before each click. Scheduled checks also count.
- Acknowledge the incident, add a note, then edit the expected code to **200**. The next check resolves it automatically. Refresh the dashboard or wait up to 20 seconds.
- Stop with Ctrl+C. Demo data is temporary and SMTP is disabled. See the [three-minute walkthrough](docs/demo.md).

## Monitor authorized public services

Run one mode at a time. Edit the root `.env` created by `npm run setup`. Add exact, comma-separated DNS hostnames to `MONITOR_ALLOWED_HOSTS`. Only include websites you control or have permission to monitor. Use dedicated, unauthenticated health URLs without sensitive query parameters. A blank list denies every public target.

| Mode                         | Command                                | Database and behavior                                                                           |
| ---------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Temporary demonstration      | `npm run demo`                         | Disposable database, one fixed fixture, no public requests                                      |
| Persistent local development | `npm run local`                        | Local MongoDB on port 27127 with files in ignored `.data/mongo`, real host policy, API and Vite |
| Your own database            | `npm run dev`                          | Uses `MONGODB_URI`, starts Express in watch mode and Vite                                       |
| API only                     | `npm run dev -w server` or `npm start` | Starts the central scheduler and email queue with Express                                       |
| Frontend only                | `npm run dev -w client`                | Proxies `/api` to the local API in development                                                  |
| Production client            | `npm run build`                        | Outputs static assets in `client/dist`                                                          |

For an external database use a MongoDB 6+ replica set or Atlas with transaction and index permissions. A standalone server cannot atomically commit related writes. The two local helpers override the URI. Local MongoDB is for trusted development machines. Restart processes after configuration changes. Verify [API health](http://localhost:5173/api/health) when both servers are running.

## Configuration

Copy [.env.example](.env.example) or run `npm run setup` once. Setup generates a random signing key and leaves existing settings untouched.

| Setting                                                          | Requirement and meaning                                                                                                             |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                                    | Required by the normal API. Include the database name. The example assumes a local replica set named rs0.                           |
| `JWT_SECRET`                                                     | Required, at least 32 characters. Use an independent random secret per environment.                                                 |
| `CLIENT_URL`                                                     | Required exact frontend origin including scheme and port. Use HTTPS in production.                                                  |
| `MONITOR_ALLOWED_HOSTS`                                          | Required to check real hosts. DNS names only, without paths, ports or wildcards.                                                    |
| `NODE_ENV`, `PORT`                                               | Default development and 4000. Use production on the hosted backend.                                                                 |
| `JWT_EXPIRES_IN`                                                 | Optional duration such as 8h, 30m or 1d. Default 8h.                                                                                |
| `HEALTH_CHECK_RETENTION_DAYS`                                    | Optional 1–3650, default 90. TTL deletion is asynchronous. Lowering this may permanently expire older checks.                       |
| `VITE_API_URL`                                                   | Public browser API base including /api. Defaults to /api via the dev proxy. Never put secrets in VITE variables.                    |
| `TRUST_PROXY_HOPS`                                               | Default 0. Set only for a verified fixed proxy chain to preserve IP rate limits.                                                    |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Optional as a group. Port 587 defaults to STARTTLS, 465 uses TLS. Use a verified sender. Missing settings cause a skipped delivery. |

## Features and stack

- React, JavaScript, Vite, Tailwind CSS, Inter, Lucide, Radix UI dialogs and menus, React Router, React Hook Form, Zod, Axios, Context and Recharts. Shared local components follow the shadcn/ui composition pattern.
- Express 5, Mongoose, MongoDB, Node HTTP and HTTPS clients, JWT cookies, bcrypt, Helmet, CORS, rate limits, dotenv and Nodemailer. One server process runs both the API and scheduled work.
- Search, filter, sort, page, edit, pause, resume, delete and manually check monitors. Inspect response codes, response time and check history.
- Investigate open, acknowledged and resolved incidents. Review notes, timeline and delivery status. Change your profile, password or email preferences.
- Vitest, React Testing Library, Supertest, Playwright, ESLint and Prettier.

## Architecture

```mermaid
flowchart LR
  Browser[React dashboard] -->|Axios and cookie| API[Express routes]
  API -->|CRUD and reports| DB[(MongoDB)]
  API -->|Check now| Engine[Monitoring service]
  Timer[Central scheduler] --> Engine
  Engine -->|Validated GET| Site[Approved public service]
  Engine -->|Check and incident transaction| DB
  DB -->|Queued events| Mail[Nodemailer worker]
  Mail --> SMTP[Optional SMTP]
```

```mermaid
erDiagram
  USER ||--o{ MONITOR : owns
  MONITOR ||--o{ HEALTH_CHECK : records
  MONITOR ||--o{ INCIDENT : experiences
  INCIDENT ||--o{ NOTIFICATION : triggers
  USER ||--o{ NOTIFICATION : receives
```

```text
client/src/      components, pages, layouts, context, hooks, services and utils
server/src/      config, models, controllers, routes, middleware, services, jobs and validators
server/tests/    unit and isolated integration tests
shared/          Zod request and form contracts
scripts/         local setup, MongoDB, demo fixture and Chrome walkthrough
docs/            design, API, verification, Code0 worksheets and screenshots
```

### Monitoring algorithm

Every second the scheduler selects due, unpaused monitors up to six available slots. A shared lock excludes parallel requests for one monitor. The probe validates DNS, connects directly to a checked address and measures elapsed time through the response end. The result and next due time are persisted together. The first two failures keep the last known state. The third opens a high-severity incident. Acknowledgement leaves it active. A successful check resets the counter, records recovery and queues a recovery email where enabled.

The next check stays on the configured interval even when a request is slow. A manual check counts toward availability and failure detection while preserving a future scheduled check. Missed slots produce no samples. Changing check rules resets a partial failure streak. A monitor already DOWN still requires a successful check to recover. See [architecture](docs/architecture.md) and [technical decisions](docs/technical-decisions.md) for the transaction, scheduling and reporting rules.

### Security and limitations

Browser writes require the configured origin and a custom header. Signed session cookies are HTTP-only and production cookies require HTTPS. Logout revokes all sessions. Every resource lookup is scoped to the authenticated owner. The production probe permits HTTP on 80 and HTTPS on 443, rejects unsafe DNS answers, never follows redirects and caps bodies at 1 MiB.

Use one always-running backend. Results represent one network location. A pause or process outage creates a gap, never invented checks. Uptime is based on check counts. Open incident clocks keep running during pauses. Deletion archives a monitor and preserves reports. Resolve active incidents before deletion or URL changes. Email delivery can fail and does not retry automatically. There is no email address verification or team sharing. Restrict access to trusted assessment users before enabling outbound mail.

Future work includes verified registration, distributed job leases, multi-region probes, hourly rollups and a provider with idempotent message delivery.

## Verification

```sh
npm test
npm run lint
npm run build
# With npm run demo open in a separate terminal and Google Chrome installed
npm run smoke
```

The [test report](docs/testing.md) covers 70 server tests, 11 client tests and a separate Chrome walkthrough. Use `npm run smoke -- --screenshots` to refresh the six demo images. See the [REST reference](docs/api-documentation.md), [GitHub and deployment instructions](docs/deployment.md), [phase record](docs/phases.md) and [25 interview questions](docs/interview-preparation.md).

[Landing page](docs/screenshots/landing.png) · [Mobile landing page](docs/screenshots/mobile.png) · [Empty workspace](docs/screenshots/empty.png) · [Mobile monitor](docs/screenshots/mobile-monitor.png) · [Incident](docs/screenshots/incident.png)

## AI development experience

**Code0 usage is unverified.** The [five proposed tasks](docs/code0-prompts.md) and [activity worksheet](docs/code0-experience.md) are preparation materials. The required record of 3–5 activities, independent checks and outcomes is still outstanding. Codex assisted with the code review, fixes and regression tests described in the [assessment review](docs/assessment-review.md).

<!-- Before submission, replace the paragraph above with 3–5 real Code0 activities. For each task, describe what Code0 contributed, how you independently checked it, and the observed outcome. Link to the relevant code, test or commit. -->

## Author

Challa Uday Kumar<br />
B.Tech Computer Science and Engineering<br />
Dayananda Sagar University · Graduation year 2028
