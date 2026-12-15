# Suggested prompts for Code0

These are proposed exercises. After each session save the real interaction, inspect the diff yourself and run the relevant tests. Keep accepted and declined suggestions separate.

## 1. MongoDB schema review and indexing

> Review server/src/models/index.js and the queries in monitoring.service.js and controllers/monitors.js. Propose one measurable improvement for users with many archived monitors. Give an explain plan experiment and explain the write and storage costs. Avoid dropping indexes or touching production data.

## 2. Monitoring engine code review

> Trace createEngine, startJobs and makeProbe. Compare a burst of slow checks with a mix of fast and slow checks. Identify one realistic scheduling weakness, propose a small improvement and outline a deterministic test for peak concurrency.

## 3. Duplicate incident prevention and recovery debugging

> Trace transition(), the acknowledge controller and both unique indexes. Design an isolated test that retries the transaction around the third failure and races acknowledgement against recovery. Explain which outcomes are valid and how you would detect duplicate messages or stale state.

## 4. React component refactoring

> Review MonitorActions, Lists, Dashboard and Monitor. Review deletion from a monitor detail page and from the last row of a paginated list. Suggest a small refactor for page recovery, preserving filters and avoiding a fetch of a deleted monitor. Describe a React Testing Library test for each route.

## 5. Automated testing and additional edge cases

> Review server/tests/integration/analytics.test.js. Extend the time-boundary cases to two monitors with simultaneous outages. Verify the dashboard and per-monitor downtime sums separately, including empty buckets. Use a temporary MongoDB database and avoid external requests.
