# Explaining IncidentPulse in an interview

## A short introduction

“I built a monitoring service for websites a team is authorized to check. React lets an operator define an expected HTTP status. Express schedules the requests independently, MongoDB stores the results and the service opens an incident after three consecutive failures. An operator can acknowledge and investigate it. A successful probe closes it automatically.”

Adapt this introduction to your actual contribution. Be ready to discuss which code was generated, which decisions you reviewed and which Code0 activities you personally completed. Use a real demo result when explaining numbers.

## Follow one request through the code

Start at `client/src/components/monitors/Editor.jsx`. React Hook Form collects fields and shared Zod rules validate them. Axios sends JSON and the browser's cookie. Express checks the origin, session, ownership and destination. The controller saves a pending document with a due time. Read `server/src/services/monitoring.service.js` next. It performs the check and starts a transaction. Finally, follow `incident.service.js` and `analytics.service.js` to see how one result changes the incident record and dashboard.

## 25 likely questions

1. **What does MERN mean here?** MongoDB persists documents. Express exposes HTTP routes. React renders the interface. Node executes the API, scheduled checks and email worker. Mongoose maps JavaScript objects to MongoDB documents.
2. **How does React communicate with Express?** Axios uses a configurable API base, sends JSON and includes credentials. React Router changes screens. The useData hook reloads reports every 20 seconds and aborts old requests on navigation.
3. **What happens during registration?** The API validates fields, normalizes email, hashes the password and inserts a user. MongoDB enforces email uniqueness even if two registrations race. The response includes a public profile and a cookie.
4. **Why bcrypt?** It stores a salted, deliberately expensive password hash. The application uses cost 12 and compares login input with the stored hash. The 72-byte limit avoids silent truncation. Passwords and hashes are excluded from API results.
5. **How does JWT authentication work?** The server signs a token containing the user ID, session version and expiry. A browser sends it in an HTTP-only cookie. Express verifies the signature, expiry and matching database version. A JWT signature protects integrity. Its payload must contain no secrets.
6. **What happens at logout or expiry?** Logout increments the user's session version and clears the cookie. Old tokens stop working across devices. A password change issues a fresh cookie. An expired session yields 401 and the frontend returns to login.
7. **Why do you need CSRF defenses?** Browsers can attach cookies automatically. Writes require the configured Origin and a custom header. An unrelated HTML form cannot supply that header. Cross-origin scripts must pass the browser's CORS checks.
8. **How do you prevent one account reading another account's data?** The verified token determines the user. Queries combine resource ID with the owner ID. History and analytics also filter by owner. The API returns 404 for foreign records to avoid confirming existence.
9. **Why separate health checks from monitors?** A monitor stores current configuration and state. A health check is one time-stamped observation. A growing array inside one monitor would increase document size and make retention and range queries harder.
10. **How do database indexes help?** An index lets MongoDB find matching records without reading the entire collection. The due index orders scheduled work, history indexes support time ranges and the TTL index eventually removes old checks. Indexes have storage and write costs.
11. **Does monitoring stop when the browser closes?** No. One Node timer checks for due work each second. React polls stored reports. Closing the browser only stops that browser's polling.
12. **How is availability tested?** A GET must finish before its timeout, stay inside the response limit and match the expected HTTP code. A 200 can fail when the operator expects 201. The service does not inspect page content.
13. **How do you measure response time?** A monotonic clock starts before DNS and stops after the response stream ends or fails. The rounded milliseconds include DNS, connection, TLS where applicable and transfer. Each probe uses a fresh connection.
14. **How do you restrict destinations?** Parse the URL, require standard HTTP or HTTPS ports, reject credentials, match an exact approved name and check every resolved address. Reject internal and special-use ranges. Pin the connection to a validated address, preserve TLS identity, refuse redirects and limit time and size.
15. **What stops overlapping checks?** Manual and automatic checks share an in-process set of busy IDs. It is updated before awaiting network work and cleared in finally. There are six slots. A second process would need shared leases.
16. **Why wait for three failures?** One timeout might be temporary. The first two failures reduce measured uptime while the status stays at its prior value. Three consecutive failures open an incident and make the monitor DOWN. A success breaks the streak.
17. **How are duplicate incidents prevented?** The threshold branch runs only when the counter reaches three. A partial unique index additionally permits only one active incident per monitor. A separate unique incident-and-type index protects the email queue.
18. **How is acknowledgement different from recovery?** Acknowledgement records that a human has started investigating. It remains active. A successful check sets UP, clears the streak and resolves the active incident, including one that was acknowledged.
19. **How do you calculate uptime?** Divide successful completed checks by all completed checks and multiply by 100. In a hypothetical run with 97 passes out of 100, availability is 97%. No observations gives N/A. Unscheduled paused intervals add no samples.
20. **How do you calculate latency and downtime?** Average only the successful elapsed times. Recorded downtime starts at detection and ends at recovery or now. Reports clip the overlap to their range. Multiple monitors can accumulate downtime simultaneously.
21. **Why a transaction?** The check, monitor, incident and queued notification should agree after a crash. MongoDB commits them together or discards the attempt. The external GET and email are kept outside the retryable transaction.
22. **How do emails work?** When both preferences allow it, a transaction creates a pending record. A worker claims it and uses Nodemailer with text and HTML. Missing configuration gives SKIPPED. Transport errors give FAILED. SENT indicates server acceptance. A real inbox still needs independent verification.
23. **What happens after a backend restart?** The schedule, streak and incident survive in MongoDB. The next scan handles overdue work once. There is no backfill. Messages interrupted mid-send are marked uncertain instead of being resent automatically.
24. **What happens if MongoDB becomes unavailable?** Startup requires a connection. During a failure, writes cannot commit and the API may return 503. On reconnection the scheduler reads persisted due times. A lost observation cannot be included in availability.
25. **How would you scale to 1,000 monitors?** At one check per minute, the workload is roughly 16.7 starts per second. At two seconds per request that implies about 34 concurrent requests before headroom. Measure service times, cap per-host concurrency, spread due times, claim work with expiring database leases and use hourly summaries. One location, six slots and raw history aggregation are deliberate assessment limits.

## Practice exercise

Draw the sequence PENDING → UP → two failures → third failure → ACKNOWLEDGED → RESOLVED. Use separate rows for monitor status, failure count, incident state and queued emails. Explain why failed attempts can appear while the monitor still shows UP.
