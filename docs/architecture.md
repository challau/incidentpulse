# Architecture and data flow

## One server, two entry points to the same check

Express handles HTTP requests. The scheduler runs independently inside the same process. Both call `createEngine().run`. A single set tracks IDs with work in flight. Manual requests and edits acquire the same lock. A busy monitor or full pool returns 409. The scheduler queries MongoDB every second, starts only as many checks as there are free slots and sorts the oldest due time first. Different monitors can complete independently.

The scheduler advances from the previous due time to the first interval boundary after completion. If a 60-second check due at 12:00 finishes at 12:00:10, the next slot stays at 12:01. A restart triggers one overdue check and skips missed slots. Manual checks count in history and the failure streak. They preserve future slots, so a scheduled check can follow shortly after a manual one.

Creation, resume and a changed interval schedule an immediate check. Name and notification edits preserve the schedule. Pausing stores the previous status and clears the due time. Changing the URL, timeout or expected code starts a fresh streak and clears the previous observation from the current status panel. History is retained. For a monitor already DOWN, changing its timeout or expected code preserves the incident and streak until a check succeeds. The URL cannot change during an active incident. Changes made while paused take effect on resume.

```mermaid
sequenceDiagram
  participant J as Scheduler or API
  participant E as Engine
  participant S as Approved service
  participant M as MongoDB
  participant N as Mail worker
  J->>E: Acquire slot and monitor lock
  E->>M: Load active monitor
  E->>S: Validated and pinned HTTP GET
  S-->>E: Status or bounded failure
  E->>M: Transaction with check, state, incident and alert
  M-->>E: Commit
  E-->>J: Release lock and report result
  N->>M: Claim one pending notification
  N->>N: Attempt mail if enabled and configured
  N->>M: Record delivery outcome
```

Network work occurs outside the transaction so a retry never repeats a probe or email. A transaction retry reloads the latest monitor. If persistence fails, the previous due time remains and a later tick can check again. The old HTTP response is lost. MongoDB reconnection cannot recreate observations during an outage.

## Storage

| Collection    | Keys and rationale                                                                                                                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| users         | Unique normalized email. Hidden password hash. tokenVersion invalidates earlier sessions.                                                                                                                                                           |
| monitors      | userId, deletedAt and name support account lists. deletedAt and nextCheckAt support due queries. previousStatus restores the pre-pause state. lastError distinguishes a failed attempt from the threshold state.                                    |
| healthchecks  | userId and monitorId each have an index with checkedAt descending. Copying the owner avoids a join for reports. The TTL index expires only checks.                                                                                                  |
| incidents     | A partial unique index on monitorId for active=true allows many resolved records and one unresolved record. Snapshots retain the name, URL and failed status. User, status and time indexes support lists. Notes and timeline entries are embedded. |
| notifications | A unique incidentId and type pair prevents repeated queue entries. Delivery state and creation time support ordered claims.                                                                                                                         |

A new incident and its DOWN message are written at failure three. Later failures leave the incident unchanged. An acknowledged incident can still recover. The first passing check flips active to false, records duration and creates a RECOVERED message if enabled. Current preferences are checked again at delivery. Unconfigured delivery is SKIPPED. A claimed message interrupted by a restart is marked FAILED with unknown outcome. This chooses a potential missed message over retrying a possibly accepted one.

## Reporting boundaries

UTC dates are stored as BSON dates. React renders local dates. Range selection uses a rolling 24 hours, 7 days or 30 days. The respective chart bins are one hour, six hours and one day. A point is placed at the bin start. Empty buckets contain no average or availability value. Counts of new incidents use detection time. Incident totals include all incidents overlapping the window. The downtime sum clips each overlap at the range boundary. Two monitors down together contribute two monitor durations.

Successful checks divided by all completed checks gives availability. Successful response times alone contribute to the mean. The last response field includes failures. Historical dashboard reports include archived monitors while status counts show only current monitors. Updating a URL keeps earlier history under that monitor ID. Create a new monitor for a clean series.

## Operations

Startup checks replica set support, initializes indexes, updates check retention, recovers interrupted deliveries and starts the HTTP listener and jobs. Shutdown stops new polling, drains in-flight work and closes MongoDB. Keep exactly one process. For higher throughput, replace in-process locks with expiring database claims and fencing tokens, partition work by due time and pre-aggregate history. Measure queue lag before raising concurrency.
