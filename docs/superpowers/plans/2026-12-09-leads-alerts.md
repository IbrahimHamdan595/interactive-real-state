# Leads and Alerts Implementation Plan (Plan 5 of 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visit request is stored safely before the visitor sees success. It passes a bot check, a 10 KB body limit and a 5-per-hour rate limit. The sales team gets an email alert within a minute (WhatsApp once Meta approves). A cron retries failed alerts. Staff see, filter and export every lead in the admin (spec §6.2 A-04, §7, §10, §11, §14; §15 row 5).

**Architecture:**
- **The visitor form** posts JSON to a new route handler, `POST /api/leads`, as spec §10 names it. A route handler can return 413 and 429 and read the body with a cap, which a server action can't.
  - The handler runs the spec §7.3 order: same-origin check, 10 KB capped read, `validateEnquiry`, Turnstile siteverify, the MongoDB-counted rate limit, insert, then `after()` for the alerts.
  - A Turnstile widget (Cloudflare's script, explicit render, `interaction-only`) adds its token to the form.
- **Alerts:**
  - The insert writes each enabled channel as already claimed, with attempt 1 and `lastTryAt`. Then `after()` sends: Resend for email, the WhatsApp Cloud API for WhatsApp, both through `fetch`.
  - The custom `worker.ts` keeps OpenNext's `fetch` and adds `scheduled()`. Every minute it calls the app's own `POST /api/cron/alerts` (bearer `CRON_SECRET`) through the OpenNext handler, so the retry runs inside the normal Next request context with `withDb`.
  - The retry claims each idle, unsent channel with a conditional update, sends, and marks `alertFailed` after 10 attempts.
- **Admin:**
  - The owner edits the alert recipients on the Compound screen.
  - Owner and sales get a Leads screen (filters through a GET form) and a CSV export route.
  - Admin token checks get a Workers rate-limit binding (ledger item).

**Tech Stack:**
- Next.js 16.4: route handlers, `after()`, server actions;
- `@opennextjs/cloudflare` with a custom worker;
- Workers Cron Triggers and the Rate Limiting binding;
- Cloudflare Turnstile;
- the Resend REST API and the WhatsApp Cloud API (Graph `v26.0`) through `fetch`;
- MongoDB Atlas through `withDb`;
- Vitest and `playwright-cli`.

**Spec:** `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` §6, §7, §10, §11, §14, §15, §16 and §17.
- The frontend brief `docs/frontend-brief.md` and `DESIGN.md` bind every screen.
- Carried items come from `docs/superpowers/plans/2026-12-03-live-data-admin-ledger.md` (its "Plan 5" section) and `docs/superpowers/plans/2026-12-04-content-admin-ledger.md` (the `/visit` anti-CSRF alert). Each is placed in a task below.

**Branch:** `plan-5-leads`, from `main` at `cfbf866`. Worktree: `.worktrees/plan-5-leads`.

**Plan series:**

| # | Plan | Covers |
|---|---|---|
| 1 | Foundation | Done |
| 2 | Viewer prototype | Done |
| 3 | Live data and admin login | Done |
| 4 | Content admin | Done |
| **5** | **Leads and alerts (this plan)** | Real enquiry storage, Turnstile, rate limit, 10 KB body limit, email and WhatsApp alerts, retry cron, Leads screen |
| 6 | Content and launch | Amenities and Location content, SEO, analytics, real-render budget, custom domain, workers.dev off, full CSP |

**User decisions (2026-12-09):**
- **Leads screen:** included in Plan 5. It has a table with filters, a CSV export and a marker on leads whose alerts failed. Owner and sales see it.
- **Alert recipients:** the owner edits them in the admin, in a "Lead alerts" section on the Compound screen. They are never committed.
- **Email sender:** Resend's test sender for now, `Lead alerts <onboarding@resend.dev>`, which reaches only the user's own Resend account email. Plan 6 verifies the custom domain and changes the `ALERT_FROM` var, with no code change.
- **WhatsApp:** built and tested now, and off by config (`WHATSAPP_ENABLED` is `"0"`) until Meta approves the template.

**Rulings (builder's calls, recorded so reviewers don't relitigate them):**
- **Route handler, not a server action.** The spec's 413 and 429 and the capped read need the raw `Request`. Next's `serverActions.bodySizeLimit` is global and would also cap the admin actions. The handler does its own Origin check (Plan 4 ledger rule).
- **No Zod.** It isn't installed, and the brief says to ask before adding dependencies. `validateEnquiry` (Plan 2, tested) stays the validator, with one added rule.
- **Identifiers follow the codebase,** not spec §11's `projectId/buildingId/unitId`. Leads store `project` (slug), `building` (slug or null) and `unit` (code or null), like `units` stores `building`. Only units found in the catalog are stored; an unknown code becomes null.
- **Channel filter** (spec A-04 "channel") means the visit type, on-site or video. WhatsApp clicks never create leads (§7.1).
- **One alert per channel per lead.** Email goes in one Resend call to every recipient. WhatsApp sends one template per number, and the channel counts as sent only when every number succeeded. A retry sends to all numbers again, because a duplicate alert beats a lost one.
- **Resend `409` counts as sent.** The idempotency key is `lead-alert/{leadId}`, and a 409 means a request with that key already went through or is in flight.
- **Leads filters use UTC calendar days** for `from` and `to`. The table shows Beirut times. Shortcut comment in the code.
- **Turnstile test secrets** (`1x…AA`, `2x…AA`, `3x…AA`) skip the `hostname` and `action` checks, because Cloudflare's test responses always say `example.com` and carry no action. A live check in Task 11 proves the deployed Worker rejects the dummy token.
- **Alert copy is English.** It goes to staff, like the English-only admin.

**[USER] steps:** marked steps need the user's Cloudflare or Resend account, or an approval (secrets, seed, deploy). Stop, ask, and continue when the user confirms.

## Global Constraints

- **Plan 3 and 4 constraints still hold:**
  - All MongoDB access goes through `withDb`, with no module-level `MongoClient` and no database access at build time.
  - There is one cache tag, `catalog`, written only with `updateTag("catalog")` inside server actions. Leads and recipients are not in the catalog, so their writes call no `updateTag`.
  - Every admin request, action and admin route verifies the Access JWT and the `users` row.
  - NEVER read, cat or print `.dev.vars` or `atlas-credentials.env`. Appending lines to `.dev.vars` is allowed; reading it back is not.
  - Scripts run as `MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/<name>.ts` and print counts or statuses only.
  - Staff emails are never committed. **Alert recipients (emails and phone numbers) are never committed either.**
- **Spec values (exact):**
  - Phone: E.164 shape `^\+[1-9]\d{6,14}$`. Date: today or later, within 6 months (the existing `dateWindow`).
  - Body: at most **10,240 bytes**. A larger declared `content-length`, or a stream that exceeds it, gets **413** before any parsing.
  - Rate limit: `ipHash = SHA-256(ip + IP_HASH_SALT)` as lowercase hex. **5 or more** leads with that hash in the last **3,600,000 ms** → **429**. The raw IP is never stored or logged.
  - Retries: the cron runs every minute (`* * * * *`). A channel is retried while `sentAt` is null and `attempts < 10`. After the 10th failed attempt the lead gets `alertFailed: true`.
  - Leads are never deleted. No code path calls `deleteOne`, `deleteMany` or `findOneAndDelete` on `leads`.
- **Lead document (`leads` collection):**

  ```ts
  type AlertState = { sentAt: Date | null; attempts: number; lastTryAt: Date; lastError: string | null };
  type LeadDoc = {
    project: string; building: string | null; unit: string | null;
    name: string; phone: string; preferredDate: string; visitType: "onsite" | "video";
    locale: "en" | "ar"; device: "mobile" | "tablet" | "desktop";
    utm: Partial<Record<"source" | "medium" | "campaign" | "term" | "content", string>>;
    ipHash: string;
    alerts: { email: AlertState; whatsapp: AlertState | null }; // null: the channel was off at insert, never retried
    alertFailed: boolean;
    createdAt: Date;
  };
  ```

  - `lastError` holds a short code only: `"config"`, `"no-recipients"`, `"http-<status>"` or `"network"`. Never a response body.
  - Indexes, created by `scripts/seed.ts`: `{ ipHash: 1, createdAt: -1 }` and `{ project: 1, createdAt: -1 }`.
- **Recipients** live on the one `projects` document as `alerts: { emails: string[]; whatsappNumbers: string[] }` (spec §11). There are at most 10 of each. Numbers are E.164. The catalog projection keeps `alerts` out of the browser, and its existing test pins that.
- **Logging:** a fixed message plus the lead id, an HTTP status or an error name. Never a name, phone, email address, token, secret, IP, ipHash or response body.
- **Route handlers** (updates the Plan 4 ledger rule):
  - `GET /media/[...key]` and `GET /api/admin/health/db` stay as they are.
  - New: `POST /api/leads` (public), `POST /api/cron/alerts` (bearer `CRON_SECRET`) and `GET /admin/leads/csv` (owner and sales).
  - A route that changes data from a browser (`/api/leads`) returns 403 unless `Origin` is present and its host equals the `Host` header, and unless `Sec-Fetch-Site`, when present, is `same-origin`.
- **Config:**
  - **Wrangler secrets:** `TURNSTILE_SECRET`, `IP_HASH_SALT`, `RESEND_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `CRON_SECRET`.
  - **Committed `vars`:** `TURNSTILE_SITE_KEY` (public), `ALERT_FROM` = `Lead alerts <onboarding@resend.dev>`, `WHATSAPP_ENABLED` = `"0"`, `WHATSAPP_TEMPLATE` = `lead_alert`, `WHATSAPP_TEMPLATE_LANG` = `en`, `SITE_URL` = `https://compound-site.morning-firefly-503d.workers.dev`.
  - **Missing config fails safe:**
    - No `TURNSTILE_SECRET` or `IP_HASH_SALT`: `/api/leads` answers 503 and stores nothing.
    - No `RESEND_API_KEY` or no recipients: the lead is stored, and the channel records `"config"` or `"no-recipients"`. It is retried and ends as `alertFailed`, which shows in the admin.
- **Dependencies:** none new. Turnstile loads Cloudflare's script, and Resend and WhatsApp use `fetch`. The brief says to ask before any dependency beyond next, react, tailwindcss, motion and next-intl.
- **Visitor rules** (Plan 2) for the form changes:
  - the brief and the DESIGN.md tokens;
  - logical CSS and `<Ltr>` for codes, dates and numbers;
  - en/ar message parity (`tests/i18n/messages.test.ts`);
  - 44 px targets;
  - screen checks at 390 and 1440 px in `/en` and `/ar`.
- **Admin UI:**
  - English, with the DESIGN.md tokens, in Operate mode (dense, no stage), with a label on every control.
  - Codes, phones and dates sit in `<Ltr>`.
  - Each page renders `<title>{Page} · Admin</title>` after its guard.
  - Load the `impeccable` skill (Operate mode, `reference/craft-floor.md`) for every UI step.
  - Check each finished screen with `playwright-cli` at 1440 and 390 px, with screenshots `shots/p5-*.png` in the plan workspace (not committed).
- **Gate for every task:** `npm test && npx tsc --noEmit && npx eslint src tests scripts --quiet`. Run `npx next typegen` first if route types are stale.

## Frontend brief coverage

- **Tokens:**
  - The widget uses `theme: "dark"`.
  - New messages reuse the form's existing alert style (`border-s-2 border-status-reserved ps-2`) and the existing `buttonClass` variants. There are no new colours, sizes or radii.
- **Screens:**
  - Enquiry keeps its side panel on desktop and its full-screen sheet on phones, its four fields and its pre-filled unit text.
  - The WhatsApp button stays above the form on phones, and the success state still names the unit.
  - The Turnstile widget sits just above the submit button at full width (`size: "flexible"`). With `appearance: "interaction-only"` it is invisible unless Cloudflare needs a click.
  - Two new blocked states, "limited" and "unverified", look like the existing "unavailable" state: an alert line with WhatsApp as the primary button.
- **Motion:** nothing added. Reduced motion is unaffected.
- **Languages:**
  - New copy in `en.json` and `ar.json`. The widget gets `language: locale`.
  - Dates and unit codes stay in `<Ltr>`.
- **Performance:** the Turnstile script loads only when a form mounts. The panel mounts its form only while open, so the compound and residence first loads don't change.
- **Workflow:**
  - Check at 390 and 1440 px in `/en` and `/ar` after the form task and after the Leads screen task.
  - One commit per task.

## Review Focus

1. **An alert sent twice, or never, when `after()` and the cron overlap, or the Worker dies between insert and send.**
   - Expected: the insert claims attempt 1 with `lastTryAt: now`.
   - The cron picks only channels idle for 50 s or more, and claims each with a conditional `$inc`. It sends only when its claim matched.
   - Email carries `Idempotency-Key: lead-alert/{id}`.
   - A lead whose `after()` died is alerted by the cron within about 2 minutes.
   - Pinned by Task 4's `retryFilter`, claim and 409 tests.
2. **Hostile text in the name: newlines, control characters, bidi overrides, HTML, or a formula like `=HYPERLINK(…)`.** It could reach the email, the WhatsApp template, the admin table or the CSV.
   - Expected: validation rejects control and bidi-override characters (Task 1).
   - The email is plain `text` with no `html` (Task 4), and WhatsApp parameters collapse whitespace (Task 4).
   - React escapes the table, and CSV cells that start with `=`, `+`, `-`, `@`, tab or CR get a leading `'` (Task 9).
3. **A double submit, or a resubmit after an error, with a single-use Turnstile token.**
   - Expected: the button is disabled while pending and until a token exists.
   - A spent token gets 403 → "unverified", and the widget remounts with a fresh token.
   - A validation error (400) doesn't spend the token, because validation runs before siteverify.
   - Pinned by Task 5's order tests and Task 6's `sendEnquiry` tests.
4. **A fresh deployment with config missing.**
   - Expected: no Turnstile secret or salt → 503 and nothing stored. The visitor sees the WhatsApp fallback.
   - No Resend key or no recipients → the lead is stored, the channel records `"config"` or `"no-recipients"`, and after 10 tries the lead shows "Alert failed" in the admin.
   - Pinned by Task 4 and Task 5 tests.
5. **Body abuse: over 10 KB, no `content-length` (chunked), malformed JSON, a cross-site POST, or a direct POST without a token.**
   - Expected: 413, 400 or 403 before any Turnstile call or database access.
   - Pinned by Task 2 and Task 5 tests, and Task 11's curl checks.

---

### Task 1: Lead input rules

**Files:**
- Modify: `src/lib/enquiry.ts`
- Test: `tests/lib/enquiry.test.ts`

**Interfaces:**
- Produces in `src/lib/enquiry.ts`:
  - `validateEnquiry` keeps its signature. A name containing `/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u` is now a `"name"` error.
  - `type Device = "mobile" | "tablet" | "desktop"` and `deviceClass(userAgent: string): Device`.
  - `UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const`, `type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>`.
  - `cleanUtm(raw: unknown): Utm`. It keeps only `UTM_KEYS`, only string values, trimmed, drops empty values and values containing `\p{Cc}`, and cuts each to 100 characters. A non-object gives `{}`.
  - `utmFromSearch(search: string): Utm` reads `utm_<key>` from a query string and returns `cleanUtm` of it.

- [ ] **Step 1: Write the failing tests**
  - `rejects a name with a newline, a tab or a bidi override`: `"Ali\nBcc: x"`, `"Ali\tX"` and `"Ali\u202Eevil"` each give `errors` containing `"name"`. `"علي حسن"` is valid.
  - `deviceClass`:
    - an iPhone Safari UA → `"mobile"`;
    - an Android UA with `Mobile` → `"mobile"`;
    - an Android UA without `Mobile` → `"tablet"`;
    - an iPad UA → `"tablet"`;
    - a macOS Chrome UA → `"desktop"`;
    - `""` → `"desktop"`.
  - `cleanUtm`:
    - `{ source: " google ", medium: "cpc", foo: "x", term: 5, content: "" }` → `{ source: "google", medium: "cpc" }`;
    - a 150-character campaign is cut to 100;
    - `"a\nb"` is dropped;
    - `null` → `{}`.
  - `utmFromSearch("?utm_source=fb&utm_campaign=spring&x=1")` → `{ source: "fb", campaign: "spring" }`.

- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/lib/enquiry.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** `deviceClass` checks in order:
  1. `/iPad|Tablet|PlayBook|Silk/i`, or `/Android/i` without `/Mobile/i` → tablet;
  2. `/Mobi|iPhone|iPod|Android/i` → mobile;
  3. anything else → desktop.

  iPadOS desktop-mode UAs read as desktop; one comment line says so.

- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.

- [ ] **Step 5: Commit:** `feat: lead input rules for names, device class and UTM`

---

### Task 2: Request guards and the Turnstile check

**Files:**
- Create: `src/server/http.ts`, `src/server/turnstile.ts`
- Test: `tests/server/http.test.ts`, `tests/server/turnstile.test.ts`

**Interfaces:**
- Produces in `src/server/http.ts`:
  - `sameOrigin(request: Request): boolean`. It is false when `Sec-Fetch-Site` is present and not `same-origin`, when `Origin` is missing or unparsable, or when `new URL(origin).host !== request.headers.get("host")`.
  - `readBody(request: Request, max: number): Promise<string | null>`. It gives null when `content-length` is above `max`, or when the streamed bytes go past `max` (it stops reading there). Otherwise it gives the UTF-8 text, and `""` for no body.
- Produces in `src/server/turnstile.ts`:
  - `verifyTurnstile(token: string, opts: { secret: string; ip: string | null; hostname: string }, fetchFn: typeof fetch = fetch): Promise<boolean>`.
    - An empty token, or one over 2,048 characters, gives false without a fetch.
    - Otherwise it POSTs `URLSearchParams({ secret, response: token, remoteip? })` to `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `signal: AbortSignal.timeout(10_000)`.
    - True only when `success === true`, `hostname === opts.hostname` and `action === "lead"`. Test secrets matching `/^[123]x0{33}AA$/` skip the hostname and action checks.
    - A non-OK status, a throw or a timeout gives false.

- [ ] **Step 1: Write the failing tests**
  - `sameOrigin`:
    - Origin `https://site.test` with Host `site.test` → true;
    - Origin `https://evil.test` → false;
    - no Origin → false;
    - `Sec-Fetch-Site: cross-site` with a matching Origin → false;
    - `Origin: null` → false.
  - `readBody`:
    - a 10,240-byte body → the string;
    - a declared `content-length: 10241` → null, and the body stream is never read;
    - a `ReadableStream` of 3 × 4,096-byte chunks with no `content-length` → null;
    - no body → `""`;
    - a 4-byte UTF-8 Arabic body decodes correctly.
  - `verifyTurnstile`, with a stub `fetchFn` that records calls:
    - success with a matching hostname and `action: "lead"` → true, and the body has `secret`, `response` and `remoteip`;
    - a hostname mismatch → false;
    - an action mismatch → false;
    - `success: false` → false;
    - a `fetchFn` that throws → false;
    - `""` → false with zero calls;
    - a 2,049-character token → false with zero calls;
    - the test secret `1x0000000000000000000000000000000AA` with `hostname: "example.com"` and no action → true.

- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/server/http.test.ts tests/server/turnstile.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement both files.** `readBody` reads `request.body.getReader()` and counts `value.byteLength`.
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat: same-origin check, capped body read and Turnstile verify`

---

### Task 3: Lead storage and the rate limit

**Files:**
- Create: `src/lib/leads.ts` (types only in this task), `src/server/leads.ts`
- Modify: `scripts/seed.ts` (two `createIndex` lines)
- Test: `tests/server/leads.test.ts`

**Interfaces:**
- Produces in `src/lib/leads.ts`:
  - `type Channel = "email" | "whatsapp"`;
  - `AlertState` and `LeadDoc` exactly as in Global Constraints;
  - `type LeadRow = Omit<LeadDoc, "ipHash">`;
  - `type Recipients = { emails: string[]; whatsappNumbers: string[] }`.
- Produces in `src/server/leads.ts` (relative `.ts` imports, like `src/server/media.ts`):
  - `RATE_LIMIT = 5`, `RATE_WINDOW_MS = 3_600_000`.
  - `hashIp(ip: string, salt: string): Promise<string>`, SHA-256 of `ip + salt` through `crypto.subtle`, as 64 lowercase hex characters.
  - `type NewLead = Omit<LeadDoc, "alerts" | "alertFailed" | "createdAt">`.
  - `recordLead(lead: NewLead, now: Date, whatsappOn: boolean): Promise<{ id: string } | "limited">`. In one `withDb`:
    1. `countDocuments({ ipHash, createdAt: { $gte: new Date(now - RATE_WINDOW_MS) } })`. At 5 or more it returns `"limited"` and inserts nothing.
    2. Otherwise it inserts `{ ...lead, alerts, alertFailed: false, createdAt: now }`.
       - `alerts.email = { sentAt: null, attempts: 1, lastTryAt: now, lastError: null }`. This is the claim for the `after()` send.
       - `alerts.whatsapp` is the same object when `whatsappOn`, else `null`.
    3. It returns `{ id: insertedId.toHexString() }`.

- [ ] **Step 1: Write the failing tests** (fake `withDb` in the style of `tests/server/content.test.ts`, recording `countDocuments` and `insertOne` arguments):
  - `hashIp`:
    - `hashIp("1.2.3.4", "s")` equals the SHA-256 hex of `"1.2.3.4s"`, computed in the test with `node:crypto`;
    - another salt gives another hash.
  - `recordLead`:
    - with a count of 4: it inserts once, the doc has `alertFailed: false`, `createdAt: now`, email attempts 1 with `lastTryAt: now`, and `whatsapp: null` when off. It returns `{ id }`.
    - with a count of 5: it returns `"limited"` and makes zero inserts.
    - the count filter equals `{ ipHash, createdAt: { $gte: new Date(now.getTime() - 3_600_000) } }`.
    - `whatsappOn: true` → `alerts.whatsapp` equals `alerts.email`.

- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/server/leads.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add `await db.collection("leads").createIndex({ ipHash: 1, createdAt: -1 })` and `createIndex({ project: 1, createdAt: -1 })` beside the other indexes in `scripts/seed.ts`. Don't run the seed; Task 11 does, with approval.
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat: lead storage with the hourly rate limit`

---

### Task 4: Alert sending and retry selection

**Files:**
- Create: `src/server/notify.ts`, `src/server/recipients.ts`
- Test: `tests/server/notify.test.ts`

**Interfaces:**
- Consumes: `LeadDoc`, `AlertState`, `Channel` and `Recipients` from `src/lib/leads.ts` (Task 3).
- Produces in `src/server/recipients.ts`:
  - `readRecipients(db: Db): Promise<Recipients>`. It reads `projects.findOne({}, { projection: { _id: 0, alerts: 1 } })`, and a missing field gives empty arrays.
- Produces in `src/server/notify.ts`:
  - `MAX_ATTEMPTS = 10`, `RETRY_IDLE_MS = 50_000`, `RETRY_BATCH = 25`, `GRAPH_VERSION = "v26.0"`.
  - `type AlertConfig = { resendKey: string | null; from: string; siteUrl: string; whatsapp: { token: string | null; phoneId: string | null; template: string; lang: string } | null }`.
  - `alertConfig(env: Record<string, unknown>): AlertConfig`. `whatsapp` is null unless `WHATSAPP_ENABLED === "1"`.
  - `retryFilter(channel: Channel, now: Date)`, which returns exactly `{ ["alerts.<ch>.sentAt"]: null, ["alerts.<ch>.attempts"]: { $lt: 10 }, ["alerts.<ch>.lastTryAt"]: { $lte: new Date(now - 50_000) } }`.
  - `emailMessage(lead: LeadDoc, siteUrl: string): { subject: string; text: string }`.
  - `whatsappParams(lead: LeadDoc): string[]`.
  - `sendChannel(channel: Channel, id: string, lead: LeadDoc, to: Recipients, cfg: AlertConfig, fetchFn: typeof fetch = fetch): Promise<string | null>`. It gives null on success, else an error code.
  - `deliverNewLead(id: string): Promise<void>`. This is the `after()` entry. It reads `getCloudflareContext().env`, loads the lead and recipients in one `withDb`, sends each non-null channel (attempt 1 was claimed at insert), and records the outcome. It catches everything and logs `("alerts: deliver failed", e.name)`.
  - `retryAlerts(now: Date): Promise<{ tried: number; sent: number }>`.
    - For each enabled channel it finds `retryFilter(ch, now)` with `limit(RETRY_BATCH)`.
    - It claims each lead with `updateOne({ _id, ["alerts.<ch>.sentAt"]: null, ["alerts.<ch>.attempts"]: a }, { $inc: { ["alerts.<ch>.attempts"]: 1 }, $set: { ["alerts.<ch>.lastTryAt"]: now } })`, and sends only when `modifiedCount === 1`.
- **Recording an outcome:**
  - Success: `$set` `sentAt: now` and `lastError: null`.
  - Failure: `$set` `lastError: code`, plus `alertFailed: true` when the claimed attempt number is 10 or more.
- **Email:**
  - `POST https://api.resend.com/emails`
  - Headers: `Authorization: Bearer <key>`, `Content-Type: application/json`, `Idempotency-Key: lead-alert/<id>`.
  - Body: `{ from, to: emails, subject, text }`, with no `html`, and a 10 s timeout.
  - `res.ok`, or status 409 → success. Any other status → `http-<status>`. A throw → `network`. No key → `config` with no fetch. No emails → `no-recipients` with no fetch.
- **WhatsApp:**
  - For each number: `POST https://graph.facebook.com/v26.0/<phoneId>/messages` with `Authorization: Bearer <token>`.
  - Body: `{ messaging_product: "whatsapp", to: <digits only>, type: "template", template: { name, language: { code: lang }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] } }`.
  - All OK → success. Otherwise the first failure's code. No token or phone id → `config`. No numbers → `no-recipients`.
- **Exact copy.** `unitLabel` is `"<unit> (<building>)"`, or `"No unit"`. Times use `Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", dateStyle: "medium", timeStyle: "short" })`.
  - Email subject: `Visit request: <unitLabel>`.
  - Email text, one line each:

    ```
    New visit request

    Name: <name>
    Phone: <phone>
    Unit: <unitLabel>
    Preferred date: <preferredDate>
    Visit: <On-site | Video call>
    Language: <English | Arabic>
    Device: <device>
    Source: <utm source / medium / campaign joined with " / ", or "Direct">
    Received: <createdAt in Beirut time>

    All leads: <siteUrl>/admin/leads
    ```

  - WhatsApp parameters, in order: name, phone, unitLabel, preferredDate, and "On-site" or "Video call". In each one, every whitespace run becomes one space, and the value is trimmed, cut to 200 characters, and `"-"` when empty.

- [ ] **Step 1: Write the failing tests** (fake `withDb` holding one lead and one project, plus a stub `fetchFn`):
  - `retryFilter("email", now)` deep-equals the exact object above.
  - `alertConfig`:
    - `{ WHATSAPP_ENABLED: "0" }` → `whatsapp: null`;
    - `"1"` → the object with template and lang from env;
    - a missing `RESEND_API_KEY` → `resendKey: null`.
  - `sendChannel("email", …)`:
    - success → null. The fetch goes to the Resend URL, with headers `Idempotency-Key: lead-alert/<id>` and `Authorization: Bearer k`, and a JSON body whose `to` equals the recipients, whose `text` contains the name and phone, and which has no `html` key.
    - 500 → `"http-500"`;
    - 409 → null;
    - a throw → `"network"`;
    - `resendKey: null` → `"config"` with zero fetches;
    - no emails → `"no-recipients"` with zero fetches.
  - `whatsappParams`:
    - a lead named `"Ali\n\n  Hassan"` gives `"Ali Hassan"`;
    - an empty unit gives `"No unit"`;
    - a 300-character name is cut to 200.
  - `sendChannel("whatsapp", …)` with 2 numbers: two fetches to `/v26.0/<phoneId>/messages`, with `to` in digits only. The second fails with 400 → `"http-400"`.
  - `retryAlerts`:
    - a claimed lead (`modifiedCount: 1`) is sent and recorded with `sentAt`;
    - a lost claim (`modifiedCount: 0`) sends nothing;
    - a failure at claimed attempt 10 sets `alertFailed: true`;
    - with `WHATSAPP_ENABLED: "0"` the whatsapp channel is never queried.
  - `deliverNewLead`, with a database error: it resolves, and `console.error` is called with exactly `["alerts: deliver failed", "Error"]`.
  - `emailMessage` copy: the subject equals `Visit request: A-0703 (a)`, and the text ends with `All leads: https://x.test/admin/leads`.

- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/server/notify.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `src/server/recipients.ts` and `src/server/notify.ts`.**
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat: lead alerts by email and WhatsApp, with claimed retries`

---

### Task 5: `POST /api/leads`

**Files:**
- Create: `src/app/api/leads/route.ts`
- Test: `tests/app/api/leads/route.test.ts`

**Interfaces:**
- Consumes:
  - `sameOrigin` and `readBody` (Task 2), and `verifyTurnstile` (Task 2);
  - `validateEnquiry`, `deviceClass` and `cleanUtm` (Task 1);
  - `hashIp` and `recordLead` (Task 3);
  - `deliverNewLead` and `alertConfig` (Task 4);
  - `getUnit` and `getProject` from `@/data`;
  - `after` from `next/server`.
- **Request body (JSON):** `{ name, countryCode, phone, date, visitType, unit, locale, token, utm }`, all strings except `utm`, an object.
- **Responses:**

  | Case | Status | Body |
  |---|---|---|
  | Cross-site | 403 | `{}` |
  | Over 10 KB | 413 | `{}` |
  | JSON that isn't an object | 400 | `{ errors: [] }` |
  | Invalid fields | 400 | `{ errors: EnquiryField[] }` |
  | Config missing | 503 | `{}` |
  | Bot check failed | 403 | `{}` |
  | Rate limited | 429 | `{}` |
  | Store failed | 503 | `{}` |
  | Stored | 200 | `{ unit?: string, date: string }` |

- **Order (spec §7.3):**
  1. `sameOrigin`.
  2. `readBody(request, 10_240)`.
  3. `JSON.parse`.
  4. `validateEnquiry` with `new Date()`.
  5. Read `TURNSTILE_SECRET` and `IP_HASH_SALT` from `getCloudflareContext().env`. If either is missing, 503 and `console.error("leads: config missing")`.
  6. `verifyTurnstile(token, { secret, ip, hostname })`, where `ip` is the `cf-connecting-ip` header or null, and `hostname` is the `Host` header without its port.
  7. Build the lead:
     - `project` is `(await getProject()).slug`;
     - `getUnit(code)` gives `unit` and `building`, or both null;
     - `locale` is `"ar"` or else `"en"`;
     - `device` is `deviceClass(user-agent ?? "")`;
     - `utm` is `cleanUtm(utm)`;
     - `ipHash` is `hashIp(ip ?? "local", salt)`.
  8. `recordLead(lead, now, alertConfig(env).whatsapp !== null)`.
  9. On `{ id }`: `after(() => deliverNewLead(id))`, then 200.

  A throw in steps 7–8 → 503 and `console.error("leads: store failed", e.name)`.

- [ ] **Step 1: Write the failing tests.** Mock `@opennextjs/cloudflare` (env), `@/server/turnstile`, `@/server/leads` (real `hashIp`, spy `recordLead`), `@/server/notify`, `@/data` and `next/server`'s `after`, which records its callbacks. Build requests with `new Request("https://site.test/api/leads", { method: "POST", headers: { origin: "https://site.test", host: "site.test", "content-type": "application/json" }, body })`.
  - `a cross-site POST is 403 and reads nothing`: Origin `https://evil.test` → 403. `verifyTurnstile` and `recordLead` are never called.
  - `an 11 KB body is 413 before Turnstile` → 413 with zero calls.
  - `malformed JSON is 400 with no errors` → `{ errors: [] }`.
  - `invalid fields are 400 and the token is not spent` → `{ errors: ["phone"] }`, with `verifyTurnstile` never called.
  - `missing IP_HASH_SALT is 503 and stores nothing`.
  - `a failed bot check is 403 and stores nothing`.
  - `a limited IP is 429 and schedules no alert`: `recordLead` returns `"limited"`, and `after` is never called.
  - `success stores the resolved unit and schedules the alert`:
    - Status 200, body `{ unit: "A-0703", date }`.
    - The `recordLead` argument has `building` from the catalog unit, `project` slug, `device: "mobile"` for an iPhone UA, a 64-character hex `ipHash`, and no field equal to the raw IP.
    - `after` was called once, and running its callback calls `deliverNewLead` with the id.
  - `an unknown unit code is stored as null`.
  - `a store failure is 503 and logs the error name only`: `recordLead` throws `new Error("getaddrinfo cluster0.mongodb.net")` → 503, and the `console.error` calls equal `[["leads: store failed", "Error"]]`.

- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/app/api/leads/route.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the route** (thin, with the logic in the server modules).
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat: POST /api/leads stores the lead and schedules alerts`

---

### Task 6: The visitor form posts real leads

**Files:**
- Create: `src/components/enquiry/send.ts`, `src/components/enquiry/Turnstile.tsx`, `src/components/shell/UtmCapture.tsx`
- Modify: `src/components/enquiry/EnquiryForm.tsx`, `src/app/[locale]/layout.tsx`, `messages/en.json`, `messages/ar.json`, `.dev.vars.example`
- Delete: `src/data/enquiry.ts`, `tests/data/enquiry.test.ts`
- Test: `tests/components/enquiry-send.test.ts`

**Interfaces:**
- Consumes: `POST /api/leads` (Task 5), and `utmFromSearch` and `cleanUtm` (Task 1).
- Produces in `src/components/enquiry/send.ts` (plain module, no directive):
  - `type EnquiryResult = { status: "idle" } | { status: "invalid"; errors: EnquiryField[] } | { status: "sent"; unit?: string; date: string } | { status: "unavailable" | "limited" | "unverified" }`.
  - `sendEnquiry(_prev: EnquiryResult, form: FormData): Promise<EnquiryResult>`.
    - It POSTs JSON to `/api/leads`. `token` is `form.get("cf-turnstile-response")`, `locale` is `form.get("locale")`, and `utm` is `cleanUtm(JSON.parse(sessionStorage.getItem("utm") ?? "{}"))`, with parse errors giving `{}`.
    - Mapping:

      | Response | Result |
      |---|---|
      | 200 | `sent` with the body's `unit` and `date` |
      | 400 with a non-empty `errors` | `invalid` |
      | 403 | `unverified` |
      | 429 | `limited` |
      | anything else, or a throw | `unavailable` |

- Produces in `src/components/enquiry/Turnstile.tsx` (client):
  - `Turnstile({ onToken, onError }: { onToken: (token: string | null) => void; onError: () => void })`.
  - It reads the site key from `<meta name="turnstile-site-key">`. With none, it calls `onError()`.
  - It loads `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` with `next/script`, and calls `turnstile.render` in `onReady` with `{ sitekey, action: "lead", theme: "dark", language: locale, appearance: "interaction-only", size: "flexible", callback: onToken, "expired-callback": () => onToken(null), "error-callback": onError }`.
  - It calls `turnstile.remove(id)` on unmount.
  - The widget's own hidden `cf-turnstile-response` input carries the token in the form.
- Produces in `src/components/shell/UtmCapture.tsx` (client, renders null): on mount, when `utmFromSearch(location.search)` has a key, it writes `sessionStorage.setItem("utm", JSON.stringify(utm))`.
- **`src/app/[locale]/layout.tsx`:**
  - It renders `<meta name="turnstile-site-key" content={env.TURNSTILE_SITE_KEY} />` when the var is set, plus `<UtmCapture />`.
  - The ledger item: `getProject().catch((e) => { console.error("layout: catalog load failed", e instanceof Error ? e.name : "unknown"); return null; })`.
- **`EnquiryForm`:**
  - It uses `useActionState(sendEnquiry, { status: "idle" })` and adds `<input type="hidden" name="locale" value={useLocale()} />`.
  - It holds `token` state. The submit is `disabled` while `pending || !token`.
  - It renders `<Turnstile key={attempt} …/>` just above the submit. `attempt` goes up whenever a result other than `sent` or `invalid` arrives, so the widget remounts with a fresh token.
  - `limited` and `unverified` render like `unavailable`: an alert line with its own message, WhatsApp as the primary button, and the submit as an outline.
  - `onError` from the widget sets the `unverified` message.
- **Copy:** `enquiry_unavailable` changes; `enquiry_limited` and `enquiry_unverified` are new.

  | Key | en | ar |
  |---|---|---|
  | `enquiry_unavailable` | We could not send your request just now. Message us on WhatsApp and we will arrange your visit. | تعذّر إرسال طلبك الآن. راسلنا عبر واتساب وسنرتب زيارتك. |
  | `enquiry_limited` | You have sent several requests in the last hour. Message us on WhatsApp and we will arrange your visit. | أرسلت عدة طلبات خلال الساعة الماضية. راسلنا عبر واتساب وسنرتب زيارتك. |
  | `enquiry_unverified` | We could not check this request. Try again, or message us on WhatsApp. | تعذّر التحقق من هذا الطلب. حاول مرة أخرى، أو راسلنا عبر واتساب. |

- **`.dev.vars.example`:** drop `ENQUIRY_DEMO`. Add `TURNSTILE_SITE_KEY=1x00000000000000000000AA`, `TURNSTILE_SECRET=1x0000000000000000000000000000000AA`, `IP_HASH_SALT=`, `CRON_SECRET=` and `RESEND_API_KEY=`, with one comment line naming Cloudflare's test keys.

- [ ] **Step 1: Write the failing tests.** In `tests/components/enquiry-send.test.ts`, stub `fetch` and `sessionStorage` with `vi.stubGlobal`:
  - **The request:** one POST to `/api/leads` with `content-type: application/json`. The body has `token` from `cf-turnstile-response`, `locale: "ar"`, and `utm: { source: "fb" }` from storage (with `foo` dropped).
  - **The mapping:**
    - 200 `{ unit: "A-0703", date: "2026-12-20" }` → `sent` with both values;
    - 400 `{ errors: ["phone"] }` → `invalid`;
    - 400 `{ errors: [] }` → `unavailable`;
    - 403 → `unverified`;
    - 429 → `limited`;
    - 500 → `unavailable`;
    - a fetch that rejects → `unavailable`.
  - **Bad storage:** `"{bad json"` in storage → the request still goes out, with `utm: {}`.

- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/components/enquiry-send.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Load `impeccable` for the form states. Delete the old server action and its test, then grep `src tests` for `data/enquiry` and `ENQUIRY_DEMO`; expect no hits.
- [ ] **Step 4: Run them to verify they pass, then the gate.** The gate includes the message-parity test. Expected: PASS.
- [ ] **Step 5: Set up local test config.**
  - Copy the main checkout's `.dev.vars` into the worktree with `cp`, if it isn't there yet.
  - Append, without reading the file:

    ```bash
    printf '\nTURNSTILE_SITE_KEY=1x00000000000000000000AA\nTURNSTILE_SECRET=1x0000000000000000000000000000000AA\nIP_HASH_SALT=%s\nCRON_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" >> .dev.vars
    ```

  - Leave `RESEND_API_KEY` unset locally, so the email channel records `"config"` and the retry path is exercised.
- [ ] **Step 6: Check the screens.** Run `npm run preview` in the background and open `http://localhost:8787` in the browser pane.
  - At 390 and 1440 px in `/en` and `/ar`: open Book a Visit from a residence, fill the form and submit. The success state names the unit, and the local `leads` count goes up by one. Check that with a one-off `node` check that prints the count only.
  - Load `/en?utm_source=fb&utm_campaign=spring`, then submit a lead. Its stored `utm` equals `{ source: "fb", campaign: "spring" }`; print only those two fields.
  - Submit until refused. The 6th lead within the hour from local shows the limited message in both languages.
  - Save screenshots as `shots/p5-form-*.png`.
- [ ] **Step 7: Commit:** `feat: visit form posts real leads with Turnstile and UTM capture`

---

### Task 7: Retry cron through a custom worker

**Files:**
- Create: `worker.ts` (repo root), `src/app/api/cron/alerts/route.ts`
- Modify: `wrangler.jsonc`, `tsconfig.json`, `cloudflare-env.d.ts` (regenerated)
- Test: `tests/app/api/cron/alerts/route.test.ts`

**Interfaces:**
- Consumes: `retryAlerts(now)` (Task 4).
- **`POST /api/cron/alerts`:**
  - No `CRON_SECRET` → 503.
  - An `authorization` header that isn't `Bearer <CRON_SECRET>` → 404. Compare the SHA-256 hex digests of the two strings, never the raw strings.
  - Otherwise `retryAlerts(new Date())` → 200 `{ tried, sent }`.
  - A throw → 503 and `console.error("alerts: retry failed", e.name)`.
- **`worker.ts`** follows OpenNext's custom-worker guide:
  - It imports `handler` from `./.open-next/worker.js`, with `// @ts-ignore`, because the file is generated at build time.
  - It exports `{ fetch: handler.fetch, async scheduled(_controller, env, ctx) {…} }`.
  - `scheduled` awaits `handler.fetch(new Request(`${env.SITE_URL}/api/cron/alerts`, { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET}` } }), env, ctx)`, and logs `("alerts: cron", status)` when not OK.
  - It re-exports `DOQueueHandler` from `./.open-next/worker.js`; the `NEXT_CACHE_DO_QUEUE` binding needs it.
- **`wrangler.jsonc`:**
  - `"main": "worker.ts"`;
  - `"triggers": { "crons": ["* * * * *"] }`;
  - add the six committed vars from Global Constraints. `TURNSTILE_SITE_KEY` is `"1x00000000000000000000AA"` until Task 11 replaces it with the real key.
- **`tsconfig.json`:** add `"worker.ts"` and `".open-next"` to `exclude`. Wrangler bundles `worker.ts`, and `tsc` must not pull in the generated bundle.

- [ ] **Step 1: Write the failing tests:**
  - no secret → 503;
  - no header → 404;
  - a wrong bearer → 404, with `retryAlerts` never called;
  - the right bearer → 200 `{ tried: 2, sent: 1 }` from a stubbed `retryAlerts`;
  - `retryAlerts` throws → 503, and the log equals `[["alerts: retry failed", "Error"]]`.
- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/app/api/cron/alerts/route.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the route, `worker.ts` and the config.** Then run `npx opennextjs-cloudflare build` and then `npm run cf-typegen`, in that order (Plan 4: typegen before a build drops the DO types). `cloudflare-env.d.ts` gains the new vars.
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Check it locally.**
  - Run `npx wrangler dev --test-scheduled --port 8787` in the background from the worktree.
  - Use the newest lead from Task 6, not a new one: local requests share one `ipHash`, so Task 6 already used up the hour's 5. With no Resend key, its email channel failed with `"config"`.
  - Then `curl -s "http://localhost:8787/cdn-cgi/handler/scheduled"` (use `/__scheduled` if that path is 404 on this wrangler).
  - The lead's `alerts.email.attempts` goes from 1 to 2 and `lastError` is `"config"`. Print those two fields only.
  - A direct `curl -X POST http://localhost:8787/api/cron/alerts` with no header → 404.
- [ ] **Step 6: Commit:** `feat: every-minute alert retries through a custom worker`

---

### Task 8: Lead alert recipients on the Compound screen

**Files:**
- Create: `src/lib/recipients.ts`, `src/app/admin/alerts-actions.ts`, `src/components/admin/AlertRecipientsForm.tsx`
- Modify: `src/server/recipients.ts`, `src/app/admin/compound/page.tsx`, `tests/app/admin/guard-order.test.ts`
- Test: `tests/lib/recipients.test.ts`, `tests/app/admin/alerts-actions.test.ts`

**Interfaces:**
- Consumes: `readRecipients` (Task 4), `requireRole` and `requireStaff`, `FormState` from `src/app/admin/content-actions.ts`.
- Produces in `src/lib/recipients.ts`:
  - `MAX_RECIPIENTS = 10`.
  - `parseRecipients(emails: string, numbers: string): { ok: true; value: Recipients } | { ok: false; field: "emails" | "numbers" }`.
    - Both lists split on newlines and commas. Entries are trimmed, empties dropped, and duplicates dropped.
    - Emails are lowercased. Each must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, be at most 254 characters, and contain no `\p{Cc}` or `\p{Cf}`.
    - Numbers drop spaces and dashes, and must match `^\+[1-9]\d{6,14}$`.
    - More than 10 in a list makes that field fail.
- Produces in `src/server/recipients.ts`: `writeRecipients(r: Recipients, by: string): Promise<boolean>`. It does `projects.updateOne({}, { $set: { alerts: r, updatedAt: new Date(), updatedBy: by } })` and returns `matchedCount === 1`.
- Produces in `src/app/admin/alerts-actions.ts` (`"use server"`):
  - `saveAlertRecipients(_prev: FormState, form: FormData): Promise<FormState>`.
  - It calls `requireStaff(["owner"])` first, then parses the `emails` and `numbers` fields.
  - Messages: `"Check the email list."`, `"Check the WhatsApp numbers. Use the +961 format."`, `"Saved."`, `"Not saved. Try again."`.
  - A write failure logs `("alerts: recipients save failed", e.name)`.
- **UI:**
  - On the Compound page, after `requireRole(["owner", "editor"])`, the owner (only) sees a section "Lead alerts".
  - It has two labelled textareas: "Alert emails, one per line" and "WhatsApp numbers, one per line" (`dir="ltr"`). Their defaults come from `withDb(readRecipients)`.
  - Under it, a note: "Emails go out now. WhatsApp alerts start once the Meta template is approved."
  - `AlertRecipientsForm` follows the `AddStaffForm` pattern (`useActionState`, status line).

- [ ] **Step 1: Write the failing tests:**
  - `parseRecipients`:
    - `"A@X.co, b@y.co\n\na@x.co"` → `["a@x.co", "b@y.co"]`;
    - `"bad"` → field `emails`;
    - `"a\u200B@x.co"` → field `emails`;
    - 11 emails → field `emails`;
    - `"+961 3 123 456"` → `["+9613123456"]`;
    - `"03123456"` → field `numbers`;
    - empty lists are valid.
  - `saveAlertRecipients`:
    - an editor and a sales user → the action rejects, with no write;
    - an owner with valid input → one `updateOne` with `alerts`, `updatedAt` and `updatedBy`, and `{ ok: true, message: "Saved." }`;
    - invalid emails → `{ ok: false, message: "Check the email list." }` with no write.
  - `guard-order.test.ts`: mock `@/server/recipients` with a `readRecipients` that pushes `"read"` to the log. The compound page row still shows the guard before any read.
- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/lib/recipients.test.ts tests/app/admin/alerts-actions.test.ts tests/app/admin/guard-order.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Load `impeccable` (Operate mode).
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Check the screen** at 1440 and 390 px with the dev bypass as owner (`shots/p5-recipients-*.png`). As editor, the section is absent. Save one placeholder email, `test@example.com`, and check the "Saved." line. Then clear the list and save again, so local data holds no recipients.
- [ ] **Step 6: Commit:** `feat: owner edits lead alert recipients`

---

### Task 9: Leads screen and CSV export

**Files:**
- Create: `src/app/admin/leads/page.tsx`, `src/app/admin/leads/csv/route.ts`
- Modify: `src/lib/leads.ts`, `src/server/leads.ts`, `src/app/admin/nav.ts`, `tests/app/admin/guard-order.test.ts`
- Test: `tests/lib/leads.test.ts`, `tests/server/leads.test.ts`, `tests/app/admin/leads-csv.test.ts`

**Interfaces:**
- Produces in `src/lib/leads.ts`:
  - `type LeadFilter = { from?: string; to?: string; building?: string; unit?: string; visitType?: "onsite" | "video" }`.
  - `parseLeadFilter(params: Record<string, string | string[] | undefined>): LeadFilter`. It reads `from`, `to`, `building`, `unit` and `visit`; a value that is an array, or invalid, is left out.
    - Dates must be real `YYYY-MM-DD`.
    - `building` matches `^[a-z0-9-]{1,40}$`.
    - `unit` is upper-cased and matches `^[A-Z0-9-]{1,20}$`.
    - `visit` is `onsite` or `video`.
  - `alertLabel(state: AlertState | null): string`. It gives `"Off"` for null, `"Sent"` once `sentAt` is set, `"Failed"` at 10 or more attempts, and otherwise `"Pending (1 try)"` or `"Pending (N tries)"`.
  - `csvCell(value: string, raw = false): string`. It always wraps in double quotes and doubles inner quotes. Unless `raw`, a leading `=`, `+`, `-`, `@`, tab or CR gets a `'` prefix.
  - `leadsCsv(rows: LeadRow[]): string`.
    - It starts with `\uFEFF` and uses `\r\n` line ends.
    - Header: `received_utc,name,phone,building,unit,preferred_date,visit_type,locale,device,utm_source,utm_medium,utm_campaign,utm_term,utm_content,email_alert,whatsapp_alert`.
    - `phone` is written with `raw = true`, because it is validated E.164.
- Produces in `src/server/leads.ts`:
  - `leadQuery(f: LeadFilter)`, a MongoDB filter. `from` → `createdAt.$gte` at `<from>T00:00:00Z`; `to` → `createdAt.$lt` at the next UTC day; `building`, `unit` and `visitType` are equality matches.
  - `listLeads(f: LeadFilter, limit: number): Promise<LeadRow[]>`. It finds by `leadQuery`, sorts `createdAt: -1`, applies the limit, and projects `{ _id: 0, ipHash: 0 }`.
- **Page `/admin/leads`:**
  - It calls `requireRole(["owner", "sales"])` first, then reads the catalog for the building select and `listLeads(filter, 100)`.
  - **Filters:** a GET form with "From" and "To" (`type="date"`), a "Building" select ("All buildings" plus the catalog names), a "Unit" text field and a "Visit type" select (All, On-site, Video call). Then a "Filter" button, a "Clear" link to `/admin/leads`, and an "Export CSV" link to `/admin/leads/csv?<same query>`.
  - **Table columns:** Received (Beirut, `<Ltr>`), Name, Phone (`<Ltr>`), Unit (`<Ltr>` code and building name), Preferred date (`<Ltr>`), Visit, Source (utm source or "Direct"), Email, WhatsApp. The last two use `alertLabel`.
  - A row with `alertFailed` shows the text "Alert failed" with the reserved status colour, so colour is always paired with text.
  - **Empty state:** "No leads match these filters."
  - **Footer:** "Showing the newest 100. Export CSV for all."
  - It renders `<title>Leads · Admin</title>`.
- **`GET /admin/leads/csv`:**
  - `requireStaff(["owner", "sales"])`. `AccessDenied` → 404, and any other error → 503.
  - Then `leadsCsv(await listLeads(parseLeadFilter(query), 10_000))`. Add the comment `shortcut: 10,000-row cap, page the export if a site passes it`.
  - Headers: `content-type: text/csv; charset=utf-8`, `content-disposition: attachment; filename="leads-<today UTC YYYY-MM-DD>.csv"`, `cache-control: no-store`.
- **Nav:** add `{ href: "/admin/leads", label: "Leads", roles: ["owner", "sales"] }` after Units.

- [ ] **Step 1: Write the failing tests:**
  - `parseLeadFilter`:
    - `{ from: "2026-12-01", to: "2026-02-30", building: "a", unit: "a-0703", visit: "video", x: "1" }` → `{ from: "2026-12-01", building: "a", unit: "A-0703", visitType: "video" }`;
    - an array value is dropped.
  - `csvCell`:
    - `=HYPERLINK("x")` → `"'=HYPERLINK(""x"")"`;
    - `-1` → `"'-1"`;
    - `csvCell("+9613123456", true)` → `"+9613123456"`.
  - `leadsCsv`: the first line is the exact header after the BOM. One row with an Arabic name keeps it intact. No line contains the `ipHash` value from the test row.
  - `alertLabel`:
    - `null` → `Off`;
    - `{ sentAt: d, … }` → `Sent`;
    - attempts 10 with no `sentAt` → `Failed`;
    - attempts 1 → `Pending (1 try)`;
    - attempts 3 → `Pending (3 tries)`.
  - `leadQuery({ from: "2026-12-01", to: "2026-12-09", unit: "A-0703" })` deep-equals `{ createdAt: { $gte: new Date("2026-12-01T00:00:00Z"), $lt: new Date("2026-12-10T00:00:00Z") }, unit: "A-0703" }`.
  - `listLeads` calls `find` with that query, `sort({ createdAt: -1 })`, `limit(100)` and a projection of `{ _id: 0, ipHash: 0 }`.
  - CSV route:
    - an editor → 404;
    - a database error after the staff check → 503;
    - sales → 200, with the CSV content type, `no-store`, and a body starting with the BOM and header.
  - `guard-order.test.ts`: add `["leads page", …]`, with `@/server/leads` mocked so `listLeads` pushes `"read"`.
- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/lib/leads.test.ts tests/server/leads.test.ts tests/app/admin/leads-csv.test.ts tests/app/admin/guard-order.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Load `impeccable` (Operate mode); follow the `UnitsTable` layout for narrow screens.
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Check the screen** at 1440 and 390 px with the dev bypass (`shots/p5-leads-*.png`).
  - The leads from Task 6 are listed newest first, and the one from Task 7 shows Email "Pending (2 tries)".
  - Filter by unit and by visit type.
  - Export a CSV and check its header and row count against the table. Print counts only.
  - As editor, `/admin/leads` is 404 and the nav has no Leads link.
- [ ] **Step 6: Commit:** `feat: admin leads screen with filters and CSV export`

---

### Task 10: Rate-limit admin token checks

**Files:**
- Modify: `wrangler.jsonc`, `src/server/auth.ts`, `cloudflare-env.d.ts` (regenerated)
- Test: `tests/server/auth.test.ts`

**Interfaces:**
- **`wrangler.jsonc`:** `"ratelimits": [{ "name": "AUTH_LIMITER", "namespace_id": "1001", "simple": { "limit": 120, "period": 60 } }]`. This needs wrangler 4.36 or later; the project has 4.170.
- **`requireStaff`:**
  - Only when the dev bypass gave no email and a `cf-access-jwt-assertion` header is present, before `verifyAccessJwt`: if `env.AUTH_LIMITER` exists and `(await env.AUTH_LIMITER.limit({ key: h.get("cf-connecting-ip") ?? "unknown" })).success` is false, throw `AccessDenied`.
  - So a flood of forged tokens from one IP stops causing JWKS fetches (live-data ledger, Plan 5).

- [ ] **Step 1: Write the failing tests** in `tests/server/auth.test.ts`, with the env mock gaining an `AUTH_LIMITER` stub:
  - `a limited IP is denied before any key fetch`: `limit` resolves `{ success: false }` with a token present → `AccessDenied`. The key resolver and the database are never called.
  - `no token never touches the limiter`.
  - `the dev bypass never touches the limiter`.
  - `an allowed IP proceeds as before`.
- [ ] **Step 2: Run them to verify they fail.** Run: `npx vitest run tests/server/auth.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Then run `npx opennextjs-cloudflare build` and then `npm run cf-typegen`.
- [ ] **Step 4: Run them to verify they pass, then the gate.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat: rate-limit admin token checks per IP`

---

### Task 11: Security review, deploy, exit test, spec and ledger

**Files:**
- Modify: `wrangler.jsonc` (real `TURNSTILE_SITE_KEY`), `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` (§7.3, §7.4, §10, §11, §15)
- Create: `docs/superpowers/plans/2026-12-09-leads-alerts-ledger.md`

- [ ] **Step 1: Security review.** Run the `security-audit` skill in guidance mode on:
  - `src/server/{http,turnstile,leads,notify,recipients,auth}.ts`;
  - `src/app/api/leads/route.ts`, `src/app/api/cron/alerts/route.ts` and `src/app/admin/leads/csv/route.ts`;
  - `src/app/admin/alerts-actions.ts`;
  - `worker.ts`.

  Fix confirmed findings, writing a failing test first.
- [ ] **Step 2: [USER] Turnstile widget.**
  - The user creates a widget in the Cloudflare dashboard, on account `deb472af32e0ff08a1a45c74a7594c60`. Give the direct link `https://dash.cloudflare.com/deb472af32e0ff08a1a45c74a7594c60/turnstile`.
  - Settings: hostname `compound-site.morning-firefly-503d.workers.dev`, mode Managed.
  - The user pastes the public site key; commit it as `TURNSTILE_SITE_KEY` in `wrangler.jsonc`.
  - The user runs `npx wrangler secret put TURNSTILE_SECRET` themselves.
- [ ] **Step 3: [USER] Resend.** The user creates a Resend account and an API key with sending access, and runs `npx wrangler secret put RESEND_API_KEY` themselves.
- [ ] **Step 4: [USER] approve the generated secrets.** Values are never printed:

  ```bash
  openssl rand -hex 32 | npx wrangler secret put IP_HASH_SALT
  ```

  ```bash
  openssl rand -hex 32 | npx wrangler secret put CRON_SECRET
  ```

  `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID` wait for Meta.
- [ ] **Step 5: [USER] approve the seed run** for the two lead indexes: `MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/seed.ts`. Expected: it prints counts only.
- [ ] **Step 6: [USER] approve the deploy:** `npm run deploy`. Expected: the deploy lists the cron trigger `* * * * *`.
- [ ] **Step 7: Exit test on the deployed Worker** (spec §15: "A test lead reaches email … within 1 minute"; §14: "try to submit 6 leads in an hour"). Every test lead is named `Plan 5 test` and stays in `compound-dev`, since leads are never deleted.
  Local test leads from Tasks 6–9 share `compound-dev`, so the deployed cron retries them too. Until recipients exist they gain tries; after that their emails also reach the owner. That is expected; only the leads below are timed.
  1. **The retry path.** With no recipients saved, submit a lead on `/en/visit` at 390 px. Admin → Leads shows Email "Pending (1 try)". Two minutes later it shows 2 or more tries: the cron runs.
  2. **[USER]** The owner signs in and adds their Resend account email under Compound → Lead alerts.
     - Within a minute, that lead's Email turns "Sent" and the email arrives.
     - Note the minutes from save to email.
  3. **The spec exit test.** Submit a new lead from `/ar` with an Arabic name and a unit. The email arrives within 1 minute; record the seconds. The Leads row and the CSV show the Arabic name intact.
  4. **The rate limit.** Keep submitting from the same browser. The request after the 5th stored lead within the hour shows the limited message.
  5. **Negative checks with `curl`:**
     - Origin `https://evil.example` → 403;
     - an 11 KB body → 413;
     - the dummy token `XXXX.DUMMY.TOKEN.XXXX` with valid fields → 403;
     - `POST /api/cron/alerts` with no header or a wrong bearer → 404;
     - `GET /admin/leads/csv` with no cookie → the Access redirect or 403.
- [ ] **Step 8: Security scan.** Run the `zap-scan` skill (local ZAP, no Docker) against the deployed workers.dev URL. Check that the `/visit` anti-CSRF alert is answered: the form now carries the Turnstile token and the API checks Origin. Fix Critical and High findings in our code, with a failing test first.
- [ ] **Step 9: Update the spec:**
  - **§7.3:** `POST /api/leads` and its status codes; the claim and `lastTryAt`; the 50 s idle gate; Resend idempotency; 409 counts as sent.
  - **§7.4:** the test sender until Plan 6; WhatsApp is off by `WHATSAPP_ENABLED`.
  - **§10:** the custom `worker.ts` calls `/api/cron/alerts` with `CRON_SECRET`; the `AUTH_LIMITER` binding; the new vars and secrets.
  - **§11:** the `leads` fields as built (`project`, `building`, `unit`, `lastTryAt`) and `projects.alerts`.
  - **§15:** Plan 5's state.
- [ ] **Step 10: Write the Plan 5 ledger** `docs/superpowers/plans/2026-12-09-leads-alerts-ledger.md`. It lists what the reviews deferred, plus these items:
  - **Plan 6 CSP:** allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`.
  - **Plan 6 email:** verify the custom domain in Resend, then change `ALERT_FROM`.
  - **Turning WhatsApp on:** create the utility template `lead_alert` in English, with 5 body parameters (name, phone, unit, date, visit type). Once Meta approves it, set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID` and change `WHATSAPP_ENABLED` to `"1"`. Each sales number opts in once (spec §7.4).
  - **Plan 6 analytics:** the `form_submit` event (spec §12).
  - **Plan 6 data:** test leads live in `compound-dev`; the live database starts empty.
- [ ] **Step 11: Whole suite.** Run: `npm test && npx tsc --noEmit && npx eslint src tests scripts --quiet`. Expected: all pass, with no output from tsc or eslint.
- [ ] **Step 12: Commit:** `docs: plan 5 exit test, security scan, spec and ledger`
