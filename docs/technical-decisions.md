# Technical decisions

| Decision                                           | Benefit                                               | Cost                                                                              |
| -------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| Two npm workspaces with a shared JavaScript module | React and Express validate the same payloads          | Builds need the repository root                                                   |
| Central one-second loop and six slots              | No per-monitor timers. Fast jobs refill free capacity | Polling costs queries. Intervals drift by request duration and queue delay        |
| MongoDB transactions                               | State, evidence and email intent commit as a unit     | Requires a replica set or compatible Atlas cluster                                |
| Soft deletion and incident snapshots               | Historical evidence survives removal                  | Storage and privacy policies must account for archives                            |
| A typed partial unique index                       | MongoDB rejects duplicate unresolved incidents        | All transitions must maintain the active flag                                     |
| Detection on the third failure                     | Avoids alerts for a transient fault                   | Detection is delayed. First failures still reduce check-based availability        |
| Single-attempt email queue                         | SMTP never blocks probing                             | SMTP acceptance cannot guarantee inbox delivery. Interrupted sends require review |
| JWT plus a per-user version                        | A password change or logout can revoke older cookies  | Each authenticated call reads the user                                            |
| Same-site frontend and API                         | Lax cookies work with sibling HTTPS subdomains        | Unrelated hosting domains need a same-origin proxy or custom domains              |
| Periodic reports                                   | Simple recovery after network failure                 | Updates may be up to 20 seconds behind. Retry manually if a request fails         |

## Trust boundaries

The input URL must use a standard HTTP or HTTPS port and carry no credentials. Only exact operator-approved hostnames qualify. The server checks all returned IPv4 and IPv6 addresses on creation, URL changes and every probe. It connects to one validated address with the original host and TLS server name. This avoids a second DNS lookup between validation and connection. Redirect targets are never fetched. The timeout covers lookup and response consumption. The service discards bodies and does not send the user's cookies. Slow, oversized and unexpected responses count as failures. A custom network route or proxy can change reachability, so use outbound firewall restrictions as a second layer.

The local demonstration maps only a fixed identifier to an ephemeral test listener. Its adapter is injected by the development launcher. Neither the standard API entry point nor its environment has a switch for bypassing address validation.

## Scope

The account is the ownership boundary. Search and pagination run server-side. The monitor comparison table combines real per-monitor aggregates with recent check bars. The UI uses local React state for filters and Context for identity. Accessible Radix primitives handle focus and menu navigation. Charts show gaps when data is absent. The dashboard presents status and analytical history separately because an UP service may have failed recent checks.

A real public deployment also needs registration abuse controls, email verification, backups, log monitoring, network egress controls and a defined retention policy for account and incident data.
