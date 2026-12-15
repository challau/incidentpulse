# Three-minute assessment demonstration

Before presenting, run `npm ci`, `npm run setup` and `npm run demo`. Let the first MongoDB download finish. Open [the local site](http://localhost:5173). Use an invented account address ending in .test and a unique disposable password. The demo replaces only destination resolution. It issues a real local GET and uses the regular database transaction, incident state machine and reports. It never contacts the domain displayed in the form.

| Time      | Action and explanation                                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:25 | Register. Show the empty dashboard. Explain that no availability is displayed until a check completes.                                                                                                             |
| 0:25–0:55 | Add “Checkout API” using the prefilled https://demo.test/health. Select expected status 201. The fixture returns 200. Save, refresh if needed and open the monitor.                                                |
| 0:55–1:20 | Show the latest failed check and PENDING state. Run Check now until the failure streak reaches three. The third failure opens one incident. A fourth failure leaves it open without duplication.                   |
| 1:20–1:55 | Go to Incidents, view and acknowledge the incident, then add a note about the expected status. Show that acknowledgement records human action while the incident remains active. The demo records SMTP as skipped. |
| 1:55–2:25 | Edit the expected code to 200. Wait for the automatic check and refresh the monitor. Show UP, the resolution timestamp and recorded duration.                                                                      |
| 2:25–2:45 | Compare the current status to historical uptime. Divide the actual successful checks by all checks. Explain the single chart point when all requests occupy the same hour.                                         |
| 2:45–3:00 | Pause and resume. Explain that the scheduler runs in Express after the browser closes. Point to the restart test and the partial unique index.                                                                     |

If a control reports a busy check, wait for completion and refresh. Scheduled checks count too. Ctrl+C stops the demo. A fresh run starts a new temporary database. Use `npm run local` with an allowlist for persistent real monitoring. Never add loopback addresses to the production policy.
