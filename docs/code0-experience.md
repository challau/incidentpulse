# Using Code0 in VS Code

I used Code0 for application walkthroughs and a frontend review. The three activities below came from working through the same project. My local baseline was 63 passing tests, a clean ESLint run and a successful production build. The [later verification report](testing.md) covers the expanded suite and automated browser checks.

## 1. Trace the browser request and session

Code0 showed how the [Axios client](../client/src/services/api.js) sends cookies and the custom request header. I followed the [Express routes](../server/src/routes/api.js) in VS Code. Registration and login come before the authentication middleware. The session lookup and monitor endpoints come after it.

My local test run covered registration, invalid credentials, protected reads and reuse of a cookie after logout. The old cookie failed after logout. The [session middleware](../server/src/middleware/auth.js) checks the signed version against the current user record. A client needs both the allowed origin and the custom header for writes.

## 2. Check MongoDB relationships and duplicates

Code0 mapped the ownership chain. An early description said four models while its table listed five. I traced the [schema definitions](../server/src/models/index.js) in VS Code. There are five models, including a separate Notification model. One monitor can have many historical incidents. The partial unique index on monitorId applies only while active is true. A second unique index covers the incident and notification type.

The database uniqueness case in my test run passed. Additional failed checks kept a single active incident and one downtime notification. The [restart test](../server/tests/integration/restart.test.js) also passed with the monitor and its history intact.

## 3. Follow an outage through recovery

Code0 walked through the [failure counter](../server/src/services/incident.service.js) and how a manual check uses the same engine as a scheduled one. My test run included the transient failure, third failure, acknowledgement, note and recovery cases in the [original integration suite](https://github.com/challau/incidentpulse/blob/6868de30526dc39898a272f83450d0cbf9ac038f/server/tests/integration/app.test.js).

The first two consecutive failures preserve the prior status. The third opens an incident. Acknowledgement records a human response and leaves the incident active. A successful check closes it. That distinction explains why the [demo after recovery](screenshots/dashboard.png) can show an online monitor with 25% uptime. Only one of the four checks passed.

## Follow-up review and implementation

Code0 highlighted a scheduling issue in an earlier version. Measuring the next interval from completion made slow probes shift future checks. The current [scheduler](../server/src/services/monitoring.service.js) uses the previous due time. The [regression tests](../server/tests/unit/monitoring.test.js) cover slow checks and missed slots. Code0 also raised a possible polling overlap. The [React hook](../client/src/hooks/useData.js) schedules its next poll after the current fetch settles, so that suggestion did not require a new timer.

The [Code0 frontend task](../.code0/tasks/6b21776864032c3550542786.md) records the interface review and proposed changes. The branch selection was cancelled before the extension applied the plan. Codex assisted with code changes, testing and documentation, including the responsive navigation, status summaries, accessible forms and [browser walkthrough](../scripts/controls.js). Screenshots use disposable demo accounts and actual local checks.
