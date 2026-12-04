# Plan 3 ledger: carried items

Plan 3 (live data and admin login) is complete on `plan-3-data`.
- The final whole-branch review found nothing critical. Its two important findings and six minors were fixed in `ac404dc..27657e0`, and a re-review was clean.
- The exit test passed on the deployed Worker on 2026-12-04.

The items below were carried forward from that review and the task reviews.

## For the user (Cloudflare dashboard)
- In the Access app **Compound admin**, change the destinations to `admin*` and `api/admin*`. `/admin.rsc` and the `/admin.segments/...` prefetch paths get past the Access lock today. The app's own check still blocks them: it shows the 404 state with no data, and logs one line per forged token.
- Real WhatsApp number: `src/lib/whatsapp.ts` and the project document, changed together.

## Plan 4 (content admin)
- **Rules that bind Plan 4:**
  - **Route handlers that change data** (uploads and the rest) must check `Origin` or `Sec-Fetch-Site`. Next gives that check to server actions only, and Access adds the JWT to any request that carries the Access cookie.
  - **Nothing sent to the browser carries admin-only fields** (`updatedBy`, `updatedAt` and the like). Units already use an explicit projection in `src/server/catalog.ts`; do the same for buildings, unit types and projects once they gain admin fields.
- **Units table:**
  - The floor filter and save-on-Enter from spec §6.2 are still missing.
  - Each Save button needs an `aria-label` ("Save A7A").
  - Disable the select while a save is pending.
  - Add an admin `<title>`.
  - Review the row density.
  - Remove the duplicated font declarations.
- **Admin `error.tsx`, and a 503 for a verified user when Atlas is down.** Today staff see 404 during an outage. Units in unpublished buildings can't be edited.
- **`updatedBy` audit trail on status changes.** It must respect the projection rule.
- **Tests to add:**
  - one that rejects an HS256 token, to pin the algorithm;
  - one that pins the guard order in the admin layout and page;
  - a `floorSummariesIn` drift test;
  - the T6a log test should use a message that contains a hostname.
- **Catalog read failures in `setUnitStatus` are silent.**
- **Seed:** it now inserts only, so changing an existing document needs a one-off migration script.

## Plan 5 (leads and alerts)
- The locale layout's `.catch` drops the catalog error silently. Log it (name only).
- Rate limiting also covers forged-token requests that trigger JWKS fetches.

## Plan 6 (content and launch)
- **Security headers:**
  - a full nonce-based CSP (today only `frame-ancestors 'none'`);
  - HSTS on the custom domain;
  - `nosniff` on static assets through a `_headers` file.
- Turn workers.dev off once the custom domain is live, which also removes the Access gap above.
- **Error page:** add a retry button using the `retry` prop of `error.tsx`, stable since Next 16.3.
- **Review the per-request rendering ruling only if the performance budget fails.** Pages render per request because the locale layout calls `connection()`; only the catalog is cached.

## Measurements to keep
- Placement `aws:eu-central-1`:
  - new Atlas connection about 100 ms;
  - status save about 1.3 s;
  - public `/en` first byte about 0.43 s from Lebanon.
- See `docs/spikes/2026-12-03-placement.md`.
