# Spike: run the Worker near Atlas (placement)

- **Date:** 2026-12-04
- **Atlas:** free M0 cluster, AWS Frankfurt (`eu-central-1`), database `compound-dev`
- **Worker:** `compound-site` on workers.dev. Baseline version `4d4620d1` has no placement. Placed version `719ac5fb` has `"placement": { "region": "aws:eu-central-1" }`.
- **Requests from:** Lebanon. Baseline requests were served in Beirut (`cf-ray …-BEY`). The placed version answers with `cf-placement: remote-FRA`.
- **Probe:** `GET /api/admin/health/db`, behind Cloudflare Access, called from a tab signed in with Google: 10 calls, 2 s apart.
  - `ms` is one full `withDb` call inside the Worker: open a new client (SRV lookup, TCP, TLS, auth), `ping`, close.
  - `rtt` is the browser's round trip. It also includes Access, the JWT check, and `requireStaff`'s own `users` lookup, which opens a second Atlas connection.

## Database probe

| # | base ms | base connect | base op | base rtt | placed ms | placed connect | placed op | placed rtt |
|---|---|---|---|---|---|---|---|---|
| 1 | 906 | 849 | 57 | 1870 | 99 | 97 | 2 | 1118 |
| 2 | 757 | 700 | 57 | 1917 | 95 | 94 | 1 | 876 |
| 3 | 755 | 699 | 56 | 1758 | 119 | 118 | 1 | 1201 |
| 4 | 689 | 633 | 56 | 1531 | 107 | 104 | 3 | 592 |
| 5 | 691 | 635 | 56 | 1516 | 140 | 138 | 2 | 915 |
| 6 | 702 | 646 | 56 | 1653 | 96 | 94 | 2 | 447 |
| 7 | 748 | 692 | 56 | 1669 | 151 | 133 | 18 | 1845 |
| 8 | 691 | 635 | 56 | 1479 | 103 | 101 | 2 | 485 |
| 9 | 688 | 632 | 56 | 1467 | 95 | 93 | 2 | 438 |
| 10 | 750 | 694 | 56 | 1691 | 99 | 97 | 2 | 472 |
| **Median** | **725** | **669** | **56** | **1661** | **101** | **99** | **2** | **734** |

`closeMs` was 0 in all 20 calls. All 20 returned 200 `{ ok: true }`.

One Atlas round trip costs 56 ms from Beirut and about 2 ms from Frankfurt. Opening a connection takes about a dozen round trips, which is why `connect` fell from 669 to 99 ms.

## Cached `/en`, time to first byte

Measured with curl from the same machine in Lebanon, after one warm-up request.

- **The brief's 3 samples:**
  - base 1.059, 0.659 and 0.399 s, a median of 0.659;
  - placed 0.545, 0.870 and 0.840 s, a median of 0.840.

  This looked like a 181 ms regression. However, the next 20 placed samples ranged from 0.36 to 7.7 s, with two failed connections, and the 12 after those had a median of 0.441 s. The home connection's noise is far larger than the 100 ms threshold.
- **Fair comparison:** the live version was switched with `wrangler versions deploy <id>@100%`, with no rebuild. The order was base, placed, base, placed, with 15 samples each and all 60 returning 200.

| Run | median TTFB (s) |
|---|---|
| base 1 | 0.468 |
| placed 1 | 0.397 |
| base 2 | 0.457 |
| placed 2 | 0.425 |
| **base, 30 pooled** | **0.463** |
| **placed, 30 pooled** | **0.425** |

Placement does not slow the public page; the pooled medians differ by -38 ms, which is within noise. Static assets are served before the Worker runs, so placement only moves HTML and RSC rendering.

## Decision

**Keep region placement (`aws:eu-central-1`).** The median `ms` of 101 is at or below 600, and the cached `/en` median TTFB is not worse than baseline (0.425 s against 0.463 s). Plan 4 does not need the Durable Object connection holder.

Notes for later plans:
- Every `withDb` call still opens a new connection, now about 100 ms instead of about 700 ms. The admin save opens about 4 connections one after another, so it should now cost roughly 0.4 s of database time instead of about 2.8 s. Plan 3 Task 7 times a real save. One client per request would cut that further if it ever matters.
- Placement is part of each Worker version: rolling back to a version without it also removes placement. Check `cf-placement: remote-FRA` after a deploy.
- Version `719ac5fb` (placed) is live.
