# REST reference

Base path `/api`. Requests and responses use JSON. A success wraps the payload in `{"data": ...}`. Errors have `{"error":{"message":"..."}}`. A 204 response has no body. Dates are ISO 8601 UTC. Resource identifiers are MongoDB ObjectIds.

All writes require `Origin` equal to CLIENT_URL and `X-IncidentPulse: 1`. Set `Content-Type: application/json` for request bodies. Browsers supply Origin automatically. Axios uses credentials. Preserve the HttpOnly session cookie with a cookie jar for command-line tests.

## Identity and system

| Method | Path               | Input and result                                                          |
| ------ | ------------------ | ------------------------------------------------------------------------- |
| GET    | /health            | Public. 200 when connected, 503 on database loss                          |
| POST   | /auth/register     | name, email, password. Returns public profile and cookie, 201             |
| POST   | /auth/login        | email, password. Returns public profile and cookie                        |
| GET    | /auth/me           | Current profile including email preference                                |
| POST   | /auth/logout       | Invalidates existing sessions and clears cookie, 204                      |
| PATCH  | /users/profile     | name, 2–80 characters                                                     |
| PATCH  | /users/password    | currentPassword, password. Renews current cookie and revokes old sessions |
| PATCH  | /users/preferences | emailNotificationsEnabled boolean                                         |

Registration and password changes require at least eight characters, one capital letter, one lowercase letter and a digit. Passwords are limited to 72 UTF-8 bytes. The shared authentication limiter allows 20 attempts per IP per 15 minutes. Health, registration and login are the only public routes.

## Monitors

Example request body for creation. Replace the hostname with an approved service.

```json
{
  "name": "Checkout",
  "url": "https://status.example.org/health",
  "intervalSeconds": 60,
  "timeoutMs": 10000,
  "expectedStatusCode": 200,
  "notificationsEnabled": true
}
```

| Method | Path                  | Behavior                                                                                                             |
| ------ | --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| POST   | /monitors             | Requires name and URL. The remaining fields default to the values above. Returns 201 PENDING. Limit 30/min/IP        |
| GET    | /monitors             | Page of monitors with metrics and up to 32 recent pass flags. Supports search, status, sort and range                |
| GET    | /monitors/:id         | Current configuration and last result                                                                                |
| PATCH  | /monitors/:id         | Non-empty subset of create fields. URL, status expectation, timeout or interval changes trigger a check when running |
| DELETE | /monitors/:id         | Archive, 204. Ongoing incidents block deletion and URL changes                                                       |
| POST   | /monitors/:id/pause   | Suspends scheduling                                                                                                  |
| POST   | /monitors/:id/resume  | Restores the prior status and schedules a check                                                                      |
| POST   | /monitors/:id/check   | Waits for one completed check, 12/min/IP. A failed website still returns API 200 with success=false                  |
| GET    | /monitors/:id/history | Newest checks first. Supports range and paging                                                                       |
| GET    | /monitors/:id/stats   | Range summary, current counts, recent incidents and chart buckets                                                    |

Allowed intervals in seconds are 60, 300, 600 and 1800. Timeout accepts 1000–30000 ms. Expected status accepts 200–599. Monitor filters accept PENDING, UP, DOWN or PAUSED. Sort by name, response (slowest first) or recent. Example `GET /api/monitors?search=checkout&status=UP&sort=response&page=1&limit=10&range=7d`.

## Incidents and analytics

| Method | Path                       | Behavior                                                                                                             |
| ------ | -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| GET    | /incidents                 | Search ID, monitor name or error. Filter by monitorId, detection range or status. Results exclude notes and timeline |
| GET    | /incidents/:id             | Snapshot, timeline, notes and owner-scoped delivery records                                                          |
| PATCH  | /incidents/:id/acknowledge | OPEN → ACKNOWLEDGED. Already handled returns 409                                                                     |
| POST   | /incidents/:id/notes       | Body text, 1–2000 characters. Returns updated incident, 201                                                          |
| GET    | /dashboard/stats           | Current status counts, completed check metrics, downtime, recent incidents and trends                                |
| GET    | /dashboard/activity        | Latest eight completed checks across this account                                                                    |
| GET    | /analytics/uptime          | Array of at and uptime values                                                                                        |
| GET    | /analytics/response-time   | Array of at and average milliseconds                                                                                 |
| GET    | /analytics/incidents       | Array of at and incidents detected                                                                                   |

Incident statuses are OPEN, ACKNOWLEDGED and RESOLVED. ACTIVE includes both unresolved statuses. List responses contain rows, total, page and pages. Pages start at 1, limit defaults to 10 and is capped at 100. Ranges are 24h, 7d or 30d. The default is 24h except for the incident list which defaults to all dates. Unavailable metrics are null.

Incident lists, detail reads and recent incidents include `elapsedMs` from the server clock. Resolved records also have a stored `durationMs`. Reports count incidents overlapping the selected range and clip each downtime interval to both boundaries. Charts count only new detections. A recovery exactly at the start contributes no overlap. For example, an outage that started yesterday and ended two seconds into today's range adds 2,000 ms to recorded downtime and zero new detections.

## Error handling

400 indicates invalid fields, IDs, destinations or ranges. 401 indicates invalid credentials or an expired session. 403 rejects invalid write origins or missing headers. 404 covers missing and foreign records. 409 covers duplicate registration, conflicting actions and busy checks. 429 indicates a rate limit. 500 indicates an unexpected server failure. 503 means unavailable infrastructure. Internal traces and remote response bodies are excluded.
