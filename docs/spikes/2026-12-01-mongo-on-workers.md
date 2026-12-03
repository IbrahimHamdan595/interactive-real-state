# Spike: MongoDB Atlas from Cloudflare Workers

- **Date:** 2026-12-01
- **Atlas:** free M0 cluster, AWS Frankfurt (`eu-central-1`), database `compound-dev`, user `compound-app` (readWrite on `compound-dev` only)
- **Worker:** `compound-site` on workers.dev, served from Cloudflare's Beirut location (`cf-ray …-BEY`)
- **Requests from:** the development machine, 10 requests 2 s apart to `GET /api/health/db`
- **What `ms` measures:** inside the Worker, opening a new client (SRV lookup, TCP, TLS, auth), a `ping`, and closing. That's one full `withDb` call.

| # | ms (in Worker) | total (curl, s) |
|---|---|---|
| 1 | 1171 | 1.614 |
| 2 | 554 | 1.091 |
| 3 | 807 | 1.162 |
| 4 | 677 | 1.137 |
| 5 | 687 | 1.541 |
| 6 | 685 | 1.535 |
| 7 | 682 | 0.963 |
| 8 | 690 | 0.946 |
| 9 | 692 | 0.958 |
| 10 | 811 | 1.092 |
| **Median** | **689** | **1.115** |

All 10 returned `{"ok":true}`. The MongoDB driver works on Workers with `nodejs_compat`.

## Decision

**Median `ms` is 689, above the 600 ms threshold. Plan 3 adds the Durable Object connection holder (spec §10).**

Note for Plan 3: the Worker ran in Beirut, while the database is in Frankfurt, so every new connection pays several Beirut–Frankfurt round trips. Cloudflare's Smart Placement (`"placement": { "mode": "smart" }` in `wrangler.jsonc`) runs the Worker near its backend. Try that first, because it's a one-line config change, then re-measure. Build the Durable Object only if the median stays above 600 ms.

workers.dev is still on. Plan 3 turns it off when the custom domain and Cloudflare Access arrive (spec §6.1).

## After the spike

The final review removed `GET /api/health/db`. It was public on workers.dev and opened a new Atlas connection on every request, so anyone looping on it could use up the M0 connection limits that lead inserts will need (spec §2: a lost lead is an anti-goal). Plan 3 re-measures through a probe behind Cloudflare Access (`/api/admin/*`), timing connect, operation and close separately.
