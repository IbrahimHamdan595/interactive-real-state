# Plan 5 ledger: carried items

Plan 5 (leads and alerts) is complete on `plan-5-leads` (`cfbf866..2d41330`, plus the docs commits). It ran Tasks 1–11 as planned, plus Task 12, added on 2026-12-09 after the live test showed that Turnstile fails for visitors on Lebanese networks.
- Every task review ended clean.
- **Security review (Task 11, Step 1):** no Critical, High or Medium issue. It had three Low findings: F1 and F2 are below, and F3 was fixed in `2d41330` (see the second final review).
- **First final review:** one Important finding. The Resend idempotency key could hide a lost email after the recipient list changed. It was fixed so the key hashes the whole email body, and the fix wave was re-reviewed clean.
- **Task 12 security check:** found a burst race on the unverified path: the count runs before the insert, so parallel requests could store more than the limit and spend Resend's daily quota. It was fixed with the `LEADS_LIMITER` binding (`450e3d7`).
- **Second final review** (over Task 12 and the fixes after the first one): one Important finding, fixed in `2d41330`. One IPv6 /64 could rotate source addresses past both unverified limits, because the F3 ruling had rested on Turnstile gating every lead. Both limits now key IPv6 by its /64. The same fix makes a throwing `LEADS_LIMITER` fail open (the hourly count still applies) and pins the trap check before the config check.
- **Deploys:**
  - First deployed on 2026-12-09 (version `c7cc2f16`).
  - The fallback deployed on 2026-12-10 at 07:10 UTC (version `bc0fc83e`). The IPv6 fix (`2d41330`) deployed at 09:24 UTC (version `6c86d1f4`). After it, `/en/visit` and `/ar/visit` loaded with Send enabled, the trap hidden and no horizontal scroll, and `/api/leads` refused a foreign origin (403) and bad input (400). Before that, every build failed for about 12 hours: Cloudflare's API answered 500 on the edge-preview endpoint through the Beirut data centre, and its status page showed Workers as degraded. Nothing in our config caused it, since the config that had deployed earlier failed the same way.

## Verified live
- **Exit test (2026-12-10, on `bc0fc83e`):**
  - **First English request (07:13 UTC):** sent without a Turnstile token and stored with `verified: false`. Its email waited with `no-recipients` until the owner set an address, then went out 168 s after the request.
  - **Second English request (07:16):** its email went out at once.
  - **Arabic request for unit A8A, same connection (07:47):** refused with 429 and the Arabic "too many requests" message. Nothing was stored.
  - **Arabic request for unit A8A, after the hour (08:40):** stored unverified with the unit, building and locale, and its email went out 1 s later.
  - **Admin → Leads:** "Unverified" shows beside the name on the new rows, and the page has no horizontal scroll at 390 px. A failed alert cell's tooltip shows its last error (`no-recipients`).
  - **CSV:** UTF-8 with a byte order mark, and the header ends with `verified`. The new rows say `no` and the older ones `yes`. The Arabic name is intact, and the alert column says `Sent`.
  - **Visit form at 390 and 1440 px, in en and ar:** no horizontal scroll (RTL `scrollLeft` stays 0), the trap input is off-screen and out of the accessibility tree, Send is enabled, and no "Verification failed" panel shows.
- **Smoke checks (2026-12-09):**
  - A foreign `Origin` got 403, an 11 KB body got 413, a dummy token got 403 and malformed input got 400.
  - `/api/cron/alerts` with no header or a wrong bearer got 404.
  - `/admin/leads/csv` with no cookie got the Access login.
- **Cron:** live 8 minutes after the first deploy, inside Cloudflare's 15-minute propagation window. The 5 leads from 2026-12-09 used their 10 attempts with `no-recipients` and show "Alert failed".
- **Security scan:** a ZAP baseline ran on `bc0fc83e` on 2026-12-10: a requestor plus a spider over 600 URLs, with form submission off. It found no High alert and nothing in Plan 5 code.
  - The Medium CSP alerts and the Low HSTS and font `nosniff` alerts are the Plan 6 security-header items carried from Plan 3.
  - Plan 4's "Absence of Anti-CSRF Tokens" alert on `/visit` did not appear. Either way the API checks `Origin`.
  - The two new alerts are Cloudflare's own: see Accepted as-is.

## For the user
- **Report the Turnstile failure to Cloudflare.** Cloudflare's troubleshooter at `debug.challenges.cloudflare.com` fails from Lebanese Wi-Fi and mobile data with 300010, "Turnstile Failed Despite Passing All Checks".
- **Check the three alert emails from 2026-12-10 arrived,** each starting with the "Unverified" line. Resend accepted all three.
- **Check the recipients form (not done yet, about 2 minutes).** In Admin → Compound → Lead alerts, enter `bad` and press Save alerts: it should be refused and keep what you typed. Then save the real list: the form should show the saved, cleaned-up list.
- **Set the alert recipients before launch.** A lead that arrives while none is set uses its 10 attempts in about 10 minutes, and its alert is never sent. The lead itself is kept.

## Before WhatsApp is switched on
- **Decide whether the template says "unverified"** before submitting it to Meta. Today it has 5 fixed parameters and can't, and changing an approved template needs a new approval.
- **Meta setup:** create the utility template `lead_alert` in English, with 5 body parameters (name, phone, unit, date, visit type). Once Meta approves it, set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID` and change `WHATSAPP_ENABLED` to `"1"`. Each sales number opts in once (spec §7.4).
- **No idempotency on WhatsApp.** A send to 10 numbers can outlast the 50 s gate, so an overlapping run could send twice. Add a key, or gate on a longer idle time.
- **Tests:**
  - a test that pins the claim filter (the fake database ignores filters, so removing `attempts: a` or `sentAt: null` stays green);
  - WhatsApp-on counterparts of the email tests;
  - a `deliverNewLead` case with `alerts.whatsapp: null`;
  - a check that the second WhatsApp number receives the message.
- **The failure record is unconditional.** A slow attempt that overlaps the next claim can end with `sentAt` set and `alertFailed` true. Add `sentAt: null` to the failure-record filter.
- **Switching WhatsApp off later** leaves leads inserted while it was on pending on that channel forever (plan-mandated).

## Plan 6 (content and launch)
- **CSP:** allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`.
- **Email:** verify the custom domain in Resend, then change `ALERT_FROM`. Today the test sender delivers only to the Resend account owner's address.
- **Custom domain:** add it to the Turnstile widget's hostnames, and point `SITE_URL` at it. Keep the zone's Pseudo IPv4 setting off: with "Overwrite Headers", `cf-connecting-ip` becomes a made-up IPv4 per IPv6 address, which would undo the /64 grouping.
- **Analytics:** the `form_submit` event (spec §12).
- **Data:** test leads live in `compound-dev`: 5 from 2026-12-09 and 3 from 2026-12-10. The live database starts empty. This joins Plan 4's "split dev and live data".
- **F2 (Low):** OpenNext buffers the whole POST body before routing, so the 10,240-byte cap limits parsing, not memory (the 413 still holds). Option: a `content-length` pre-check in `worker.ts`.
- **Leads screen index:** add `{ createdAt: -1 }` for the newest-first list. The seed creates `{ ipHash, createdAt }` and `{ project, createdAt }`, and neither serves an unfiltered sort by `createdAt`.
- **Generated types:** `cloudflare-env.d.ts` follows the local `.dev.vars` (it still lists `ENQUIRY_DEMO` and lacks the Resend and WhatsApp names). Regenerate it from a clean variable list.

## Later (no plan yet)
- **Builds need Cloudflare's API.** `next.config.ts` calls `initOpenNextCloudflareForDev()`, which starts the remote proxy for the R2 and Images bindings during `next build` too. A Cloudflare API outage therefore blocks every deploy, as it did on 2026-12-09. Check OpenNext's docs on running it only in `next dev`.
- **Text cleaning (F1, Low):** the name filter misses U+2028/2029, LRM/RLM and zero-width characters, and `cleanUtm` drops only control characters, not bidi overrides. Those characters reach the plain-text alert email. `cleanUtm` accepts arrays (harmless), and `slice` counts UTF-16 units.
- **Retry loop:**
  - One database error drops the rest of a tick, including the WhatsApp loop: there is no per-lead isolation.
  - The find has no sort, so under a backlog the same 25 leads come back each tick. Sort by `lastTryAt`.
  - A crash after a successful claim at attempt 10 leaves the lead at 10 attempts, not sent and not flagged.
- **`worker.ts`:** `scheduled` has no try/catch around `handler.fetch`. The runtime logs the error and the next minute retries.
- **Admin:**
  - "Export CSV" is a `next/link`, so the export runs twice (an RSC fetch, then a full load). Use a plain `<a>`.
  - Duplicate query keys: the CSV route takes the last value, while the page drops arrays.
  - `listLeads` awaits the catalog before the query instead of running them together.
- **Request body:** a non-numeric `content-length` skips the declared-size check (the stream cap still holds).
- **Form:** a 200 whose body can't be read shows "unavailable" and a fresh widget, so a retry could store a duplicate lead (theoretical).
- **Duplicated helpers:** the SHA-256 hex helper, the E.164 regex, `MAX_ATTEMPTS = 10`, and the `Device` and `Utm` types are declared more than once.
- **Literal invisible characters in source:** U+FEFF in `src/lib/leads.ts` and its test, and U+200B in `tests/lib/recipients.test.ts`. Use escapes.
- **Tests to add:**
  - route cases for a missing or non-string token, JSON primitives, `TURNSTILE_SECRET` alone missing, an absent `cf-connecting-ip`, and the 403 body;
  - exact hourly-window edges;
  - the burst 429 and the limit of 5, which today are mock-level only (the count logic is covered by the `recordLead` tests);
  - restore console spies in `afterEach`;
  - a split multi-byte character and a stream error in `readBody`;
  - "Bearer " with an empty secret on the cron route;
  - phone-number dedupe, and more than 10 raw entries collapsing to 10 or fewer, in the recipients parser;
  - Silk and tablet user agents.
- **Recipients form, after a save:** the whole form is keyed and remounts, so keyboard focus drops to the page and "Saved." may not be announced. Key only the textareas.
- **Turnstile box:** when it fails after the interactive checkbox showed (about 36 s), it hides itself and Send moves up about 90 px, possibly under the visitor's finger. Keep its height until the next submit, or accept it.
- **A bad token still gets 403,** which no longer stops a bot (it can drop the token) but refuses real visitors when siteverify itself fails (a network error, a timeout or a rotated secret), with nothing logged. Option: treat a siteverify transport error as unverified, or at least log `leads: turnstile rejected` with the error code.
- **`verified` type:** `LeadDoc.verified` is typed as always present, but older documents lack it. Every reader uses `=== false` today; make it `verified?: boolean` on the stored type so a future `!lead.verified` can't misread old leads.
- **Recipients form:** the mandated email regex accepts `<`, `>` and `"`. The textareas have no `spellCheck={false}` or raw length cap. A list that canonicalizes to the stored one keeps the raw typed text.

## Watch
- **Unverified spam.** The owner accepted the risk on 2026-12-09. Watch Admin → Leads for junk. If it comes, tighten `UNVERIFIED_LIMIT`, or require Turnstile again once it works in Lebanon.
- **Shared addresses.** Mobile carriers often put many phones behind one public IP (carrier-grade NAT); this is not checked for Lebanese carriers. Two visitors on one IP within an hour use up its unverified allowance, and the third sees the WhatsApp fallback. The same holds for staff behind one office NAT on `AUTH_LIMITER` (120 a minute).
- **Turnstile in Lebanon.** Re-test now and then. If it starts passing, most new leads become verified on their own.
- **Cloudflare free-plan subrequests.** A backlogged tick could pass 50 subrequests on the Free plan. The project is on Workers Paid (10,000).

## Accepted as-is
- **Unverified leads are accepted** (owner decision, 2026-12-09), with the trap field, 2 per hour per connection, the burst limiter and the "Unverified" label.
- **The trap field is named `message`** and checked before Turnstile. A visitor whose autofill extension fills it gets 403 and uses WhatsApp.
- **The unverified limit counts every lead from the connection,** verified or not. A visitor who already sent 2 verified leads can't send a third, unverified one within the hour.
- **The Turnstile failure panel is hidden,** because the form sends anyway. A visitor who could have passed an interactive retry is sent as unverified.
- **No `expired-callback`.** Turnstile refreshes on its own, and a 403 remounts the widget.
- **A Resend 409 counts as sent.** A repeat with the same key returns Resend's first response. Because the key covers the whole email body, a 409 can only mean a request with that key is still in progress. The 50 s idle gate is longer than the 10 s send timeout, so in practice that doesn't happen.
- **ZAP 90003, no SRI on the Turnstile script.** Cloudflare says to load `api.js` from its exact URL and never proxy or cache it, because it changes with updates, so a pinned hash would break the widget.
- **ZAP 10054, `CF_AppSession` without SameSite.** This is Cloudflare Access's own CSRF cookie on `/admin`, which Cloudflare's docs list with SameSite `None`.
- **`readBody` throwing on a broken stream gives 400** (Task 5 ruling). The visitor sees "unavailable" instead of a 5xx being logged.

## Triaged out
- Resolved during the plan: the RTL trap-field check (done live), the unverified notice that stayed after an auto-retry token (superseded by Task 12), and the stale `layout.tsx` cast (dropped in Task 7).
- About 10 cosmetic or report-only minors: needless casts, mock import paths, a Vite CJS notice that predates this plan, and two commits where one was planned.
