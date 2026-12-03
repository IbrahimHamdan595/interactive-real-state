# Live Data and Admin Login Implementation Plan (Plan 3 of 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The visitor site reads its catalog from MongoDB through a cached data layer, staff log in to `/admin` with Google 2-step through Cloudflare Access, and a unit-status change in the admin shows on the site at once (spec A-01, §15 weeks 3–5 exit test).

**Architecture:**
- **Data layer:** `@/data` keeps its exact signatures. Behind it, one `getCatalog()` loads the project, buildings, unit types and units from MongoDB in a single `withDb` call, cached by Next's `unstable_cache` under the tag `catalog`. The existing accessor logic becomes pure functions over that catalog, and the mock becomes a test fixture and the seed source.
- **Pages:** cached by OpenNext in R2. A D1 tag cache and a Durable Object queue support on-demand invalidation.
- **Admin edits:** an admin server action verifies the Access JWT, writes to MongoDB and calls `updateTag("catalog")`.

**Tech Stack:**
- Next.js 16.4 (`unstable_cache`, `updateTag`, server actions);
- `@opennextjs/cloudflare` with an R2 incremental cache, `doQueue` and `d1NextTagCache`;
- MongoDB Atlas through the existing `withDb`;
- Cloudflare Access (Google identity provider) with `jose` for JWT verification;
- Vitest and `playwright-cli`.

**Spec:** `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` §6 (admin), §6.3 (freshness), §10 (architecture) and §11 (data model). The frontend brief `docs/frontend-brief.md` and `DESIGN.md` bind any UI. The Plan 2 ledger `docs/superpowers/plans/2026-12-01-viewer-prototype-ledger.md` lists the items carried here.

**Branch:** `plan-3-data` (already holds `b3bc8de`, the `ws`/`terser` overrides).

**Plan series (renumbered 2026-12-03):**

| # | Plan | Covers |
|---|---|---|
| 1 | Foundation | Done |
| 2 | Viewer prototype | Done |
| **3** | **Live data and admin login (this plan)** | MongoDB catalog, page cache, Access and roles, units status table, connection speed |
| 4 | Content admin | Media upload to R2, hotspot editor, buildings, unit types and rooms editing, users screen |
| 5 | Leads and alerts | Real enquiry storage, Turnstile, rate limit, 10 KB body limit, email and WhatsApp alerts, retry cron |
| 6 | Content and launch | Amenities and Location content, SEO, analytics, real-render budget, custom domain, workers.dev off |

**User decisions (2026-12-03):**
- R2 is enabled; the user adds the payment method.
- Staff log in with Google accounts with 2-step verification.
- Images above 1,200 px stay WebP (Cloudflare's AVIF limit).

**[USER] steps:** marked steps need the user's Cloudflare or Google account. Stop, ask, and continue when the user confirms.

## Global Constraints

- Everything binding in Plan 2's Global Constraints still holds for any visitor-facing change: the brief, the DESIGN.md tokens, logical CSS, `<Ltr>`, flat messages with en/ar parity, tests under `tests/`, staging named paths only, and screen checks at 390 and 1440 px in `/en` and `/ar`.
- **Data access:**
  - Pages and components keep calling `@/data` with today's signatures. No page imports `mongodb` or `src/server/*` directly, except admin server code.
  - All MongoDB access goes through `withDb` (`src/server/db.ts`). No module-level `MongoClient`.
  - No database access at build time. Data routes render on first request, then come from the cache. `next build` must succeed with no `MONGODB_URI` available.
- **One cache tag:** `catalog`. Visitor reads go through `unstable_cache(..., { tags: ["catalog"] })`. Admin writes call `updateTag("catalog")` inside the server action, never `revalidateTag` without a profile.
- **Every admin request and every admin server action** verifies `Cf-Access-Jwt-Assertion` with `jose`:
  - `createRemoteJWKSet` on `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`;
  - `issuer` equal to `ACCESS_TEAM_DOMAIN`;
  - `audience` equal to `ACCESS_AUD`.
  - Then it loads the role from the `users` collection by lower-cased email.
  - A missing or invalid token, or an unknown email, gets no data: 403 from API routes and 404 from admin pages.
- **Roles:**
  - `owner`: everything.
  - `sales`: unit status.
  - `editor`: unit status. Content editing comes in Plan 4.
- **Local development bypass:** only when the request host is `localhost` or `127.0.0.1` AND `ACCESS_DEV_EMAIL` is set in `.dev.vars`. Never put it in `wrangler.jsonc`.
- **Secrets and scripts:**
  - Secrets stay in Wrangler secrets or `.dev.vars`. NEVER read, cat or print `.dev.vars` or `atlas-credentials.env`.
  - Scripts that need `MONGODB_URI` run as `node --env-file=.dev.vars scripts/<name>.ts` and never print the environment.
  - Staff emails are never committed: they are seeded by a script the user runs.
- **Dependencies:** `jose` is the only new one (approved in spec §10). Anything else: ask the user.
- **Admin UI language [call]:** the admin lives at `/admin` in English only, with its own layout. Arabic content fields come in Plan 4. It uses the DESIGN.md tokens and fonts, in Operate mode: dense, scannable, no stage or scrims.
- **Security reviews (user CLAUDE.md):**
  - Run the `security-audit` skill on `src/server/auth.ts`, the admin server actions and the scripts before Task 6 is called done.
  - Run `zap-scan` against the deployed workers.dev URL in Task 7.

## Review Focus

1. **A forged, expired, wrong-audience or missing Access token, or a valid token for an email not in `users`.** It gets no admin HTML, no data and no write: 403 from API routes, 404 from admin pages. Pinned by the `verifyAccessJwt` and `requireStaff` tests in Task 4 and the curl checks in Task 7.
2. **A staff edit that visitors don't see.** The residence page or `/residences` keeps the old status more than 60 s after a save. Pinned by Task 7's exit test, run against the deployed Worker and the R2 cache, not only locally.
3. **MongoDB is unreachable during a visit.** Already-cached pages still serve. An uncached page shows a quiet localized error state with WhatsApp, never a stack trace or a blank screen. Pinned by Task 3's error boundary and a forced-failure check.
4. **A server action posted directly with a forged status or unknown unit code.** It is rejected server-side after the staff check, and nothing is written. Pinned by Task 5's `parseStatusUpdate` tests and the action guard.
5. **The build quietly connects to MongoDB, or fails without it.** Pinned by Task 3's build check with no `MONGODB_URI`.

---

### Task 1: Page cache on R2, D1 and a Durable Object queue

**Files:**
- Modify: `wrangler.jsonc`, `open-next.config.ts`

**Interfaces:**
- Produces bindings:
  - `NEXT_INC_CACHE_R2_BUCKET` (R2 bucket `compound-site-cache`);
  - `NEXT_CACHE_DO_QUEUE` (class `DOQueueHandler`, SQLite migration tag `v1`);
  - `NEXT_TAG_CACHE_D1` (D1 database `compound-site-tags`);
  - the existing `WORKER_SELF_REFERENCE`.
- `open-next.config.ts` uses `r2IncrementalCache`, `doQueue` and `d1NextTagCache`.

- [ ] **Step 1: [USER] Enable R2.** In the Cloudflare dashboard, open R2, add a payment method if asked, and enable R2. The free allowance covers this project.

- [ ] **Step 2: Create the bucket and the database**

Run: `npx wrangler r2 bucket create compound-site-cache` and `npx wrangler d1 create compound-site-tags`
Expected: both succeed. Copy the D1 `database_id` into `wrangler.jsonc`; it is not a secret.

- [ ] **Step 3: Configure the bindings and OpenNext**

Add the three bindings, the Durable Object binding and the migration to `wrangler.jsonc`, exactly in the shape of OpenNext's "small site" example (read `https://opennext.js.org/cloudflare/caching` or `/websites/opennext_js` in Context7). Set `open-next.config.ts` to:

```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

export default defineCloudflareConfig({ incrementalCache: r2IncrementalCache, queue: doQueue, tagCache: d1NextTagCache });
```

Create the D1 `revalidations` table the way the OpenNext docs prescribe for this version. Check whether `opennextjs-cloudflare deploy` or `populateCache` does it, and record which in the report.

- [ ] **Step 4: Verify locally and deployed**

Run `npm run preview`. Request `/en` twice and `/en/b/a` twice.
Expected: 200 every time, with no binding errors in the preview log.

Run `npm run deploy`, then load `/en` and `/ar` on the deployed URL.
Expected: 200, no console errors, and objects appear in the `compound-site-cache` bucket (`npx wrangler r2 object list compound-site-cache` or the dashboard).

- [ ] **Step 5: Commit:** `chore: R2 page cache, D1 tag cache and DO queue for OpenNext`

---

### Task 2: Seed the MongoDB catalog

**Files:**
- Create: `src/server/catalog-docs.ts`, `scripts/seed.ts`
- Modify: `src/data/types.ts` (add `Catalog`)
- Test: `tests/server/catalog-docs.test.ts`

**Interfaces:**
- Consumes: `project`, `buildings`, `unitTypes` and `units` from `src/data/mock.ts`; types from `@/data/types`; `withDb`.
- Produces:
  - `type Catalog = { project: Project; buildings: Building[]; unitTypes: UnitType[]; units: Unit[] }`, defined in `src/data/types.ts`.
  - `catalogDocs(c: Catalog): { projects: Project[]; buildings: Building[]; unitTypes: UnitType[]; units: Unit[] }`, which returns plain documents keyed by `slug` / `code`, the same field names as `@/data/types`.
  - Collections in the database named by `MONGODB_DB`: `projects`, `buildings`, `unitTypes`, `units` and `users`.
  - Indexes, all unique: `buildings {slug}`, `unitTypes {building, slug}`, `units {code}`, `users {email}`.

- [ ] **Step 1: Write the failing test**

```ts
import { catalogDocs } from "@/server/catalog-docs";
import { project, buildings, unitTypes, units } from "@/data/mock";
const docs = catalogDocs({ project, buildings, unitTypes, units });
it("maps the mock catalog one-to-one", () => {
  expect(docs.projects).toHaveLength(1);
  expect(docs.buildings).toHaveLength(3);
  expect(docs.unitTypes).toHaveLength(4);
  expect(docs.units).toHaveLength(28);
});
it("keeps every key unique", () => {
  expect(new Set(docs.units.map((u) => u.code)).size).toBe(28);
  expect(new Set(docs.unitTypes.map((t) => `${t.building}/${t.slug}`)).size).toBe(4);
});
it("adds no Mongo-only fields", () => {
  for (const d of [...docs.buildings, ...docs.units]) expect(d).not.toHaveProperty("_id");
});
```

- [ ] **Step 2: Run to verify it fails, implement, run to verify it passes**

- [ ] **Step 3: Write `scripts/seed.ts`**
  - It upserts every document with `replaceOne({key}, doc, { upsert: true })`, so it is idempotent, and creates the four unique indexes.
  - It prints only counts.
  - It refuses to run if `MONGODB_DB` is missing, printing "MONGODB_DB is not set".
  - `MONGODB_DB` comes from `wrangler.jsonc` vars, so pass it on the command line: `MONGODB_DB=compound_dev node --env-file=.dev.vars scripts/seed.ts`.

- [ ] **Step 4: Seed Atlas**

Run: `MONGODB_DB=compound_dev node --env-file=.dev.vars scripts/seed.ts` twice.
Expected: both runs print `projects 1, buildings 3, unitTypes 4, units 28`. The second run changes nothing (idempotent).

- [ ] **Step 5: Commit:** `feat: seed the MongoDB catalog from the mock`

---

### Task 3: `@/data` reads the catalog from MongoDB

**Files:**
- Create: `src/data/catalog.ts` (pure accessors), `src/server/catalog.ts` (loader), `src/app/[locale]/error.tsx`
- Modify: `src/data/index.ts`, `src/components/compound/CompoundView.tsx`, data routes' `generateStaticParams` and `dynamicParams`
- Test: move today's accessor tests to `tests/data/catalog.test.ts` (pure functions over the mock catalog); add `tests/data/index.test.ts` delegation tests

**Interfaces:**
- Produces in `@/data/catalog` (pure, synchronous, over a `Catalog`):
  `projectOf(c)`, `listBuildingsIn(c)`, `buildingIn(c, slug)`, `floorSummariesIn(c, building)`, `unitTypeIn(c, building, type)`, `unitIn(c, code)`, `unitForResidenceIn(c, building, type, code)`, `listUnitsIn(c, filter)`, `availableCountIn(c, building)`. Each has the same behaviour as today's accessor.
- Produces in `src/server/catalog.ts`: `loadCatalog(): Promise<Catalog>`, which opens one `withDb` call, runs four `find({}, { projection: { _id: 0 } })` reads, and validates that the project exists.
- `@/data` keeps every exported signature unchanged: `getProject`, `listBuildings`, `getBuilding`, `listFloorSummaries`, `getUnitType`, `getUnit`, `unitForResidence`, `listUnits`, `availableCount`, `submitEnquiry` via `./enquiry`. Each calls `getCatalog()`, which is `unstable_cache(loadCatalog, ["catalog"], { tags: ["catalog"] })`, then the pure function.

- [ ] **Step 1: Move the logic behind pure functions (refactor under green tests)**

Move the existing accessor bodies into `src/data/catalog.ts` as the pure functions above. Point the existing tests at them with the mock catalog.
Run: `npm test`. Expected: PASS, with the same assertions and nothing weakened.

- [ ] **Step 2: Write the failing delegation tests**

Build `const mock: Catalog = { project, buildings, unitTypes, units }` from `@/data/mock`. Mock `@/server/catalog` so `loadCatalog` resolves to `mock`, and mock `next/cache` so `unstable_cache(fn)` returns `fn`. Then:

```ts
it("serves accessors from the loaded catalog", async () => {
  expect((await listUnits({ status: "sold" })).every((u) => u.status === "sold")).toBe(true);
  expect(await getBuilding("zzz")).toBeUndefined();
});
it("never throws on drifted data: a unit whose type is missing is skipped", async () => {
  vi.mocked(loadCatalog).mockResolvedValue({ ...mock, units: [...mock.units, { code: "Z1A", building: "a", floor: 1, type: "gone", status: "available" }] });
  expect((await listUnits({})).some((u) => u.code === "Z1A")).toBe(false);
});
```

- [ ] **Step 3: Implement `loadCatalog`, `getCatalog` and the drift handling.** Replace every non-null `!` lookup in `src/data/*` and `CompoundView.tsx` with a skip, or a `notFound()` at the page. This is the Plan 2 final-review carry.

- [ ] **Step 4: No database at build time**

- Data routes (`/[locale]`, `/b/[building]`, `/floor/[floor]`, `/residence/...`, `/residences`) must not query at build time:
  - Their `generateStaticParams` return `[]`, or are removed.
  - The floor route's `dynamicParams = false` becomes `true`. The page already 404s unknown floors; keep it.
  - The locale layout's `generateStaticParams` (the locales only) stays.
- Add `src/app/[locale]/error.tsx` (a client component): a quiet localized message plus the WhatsApp button, with message keys in en and ar. Never show error details.

Run: `env -u MONGODB_URI npx next build` (or the shell's equivalent with the variable unset).
Expected: the build succeeds, and no "MONGODB_URI is not set" appears in the build output.

- [ ] **Step 5: Verify against Atlas in the Workers runtime**

Run `npm run preview`, then curl the Task-4-of-Plan-2 smoke URLs (`/en`, `/en/b/a`, `/en/b/a/floor/7`, `/en/b/a/residence/a1?unit=A7A`, `/en/residences`, plus 404s for `/en/b/zzz` and `/en/b/a/floor/99`).
Expected: the same statuses and counts as Plan 2, now served from Atlas data.

Forced failure: run the preview with a bad URI override (`-- --var MONGODB_URI:mongodb://127.0.0.1:1/`) and load an uncached page.
Expected: the error state renders with WhatsApp, and no stack trace appears in the HTML.

- [ ] **Step 6: Commit:** `feat: @/data reads a cached MongoDB catalog`

---

### Task 4: Cloudflare Access with Google 2-step, and staff roles

**Files:**
- Create: `src/server/auth.ts`, `scripts/add-staff.ts`, `src/app/api/admin/health/db/route.ts`
- Modify: `wrangler.jsonc` (vars `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`), `.dev.vars.example` (`ACCESS_DEV_EMAIL=`), `package.json` (`jose`)
- Test: `tests/server/auth.test.ts`, `tests/app/api/admin/health/db/route.test.ts`

**Interfaces:**
- Produces in `src/server/auth.ts`:
  - `type Role = "owner" | "sales" | "editor"` and `type Staff = { email: string; role: Role }`.
  - `verifyAccessJwt(token: string | null, cfg: { teamDomain: string; aud: string }, keys?: JWTVerifyGetKey): Promise<{ email: string }>`. It throws on a missing, invalid, expired, wrong-issuer or wrong-audience token, or a token with no email. `keys` defaults to `createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`))`.
  - `devBypassEmail(host: string, devEmail: string | undefined): string | null`. It returns `devEmail` only when the host is `localhost` or `127.0.0.1` (any port) and `devEmail` is non-empty.
  - `requireStaff(allowed: Role[]): Promise<Staff>`:
    - It reads `headers()`, applies the dev bypass or verifies the JWT, then loads `users` by lower-cased email through `withDb`.
    - It throws `AccessDenied` (exported) when anything fails.
    - It never logs the token.
- Produces `GET /api/admin/health/db`. It calls `requireStaff(["owner"])`, then returns `{ ok, ms, connectMs, opMs, closeMs }`, the timings Task 6 needs. It returns 403 `{ ok: false }` on `AccessDenied`.

- [ ] **Step 1: [USER] Set up Cloudflare Access**
  1. In Cloudflare Zero Trust, choose a team name (the free plan is enough).
  2. Add **Google** as an identity provider; this needs a Google Cloud OAuth client. Follow Cloudflare's Google IdP guide, and the controller guides the user step by step.
  3. Create a **self-hosted application** for `compound-site.morning-firefly-503d.workers.dev` with paths `admin` and `api/admin`.
  4. Add a policy that allows the user's email.
  5. Copy the application **AUD tag** and the team domain (`https://<team>.cloudflareaccess.com`). Neither is a secret.

- [ ] **Step 2: Install and write the failing tests**

Run: `npm i jose`

`tests/server/auth.test.ts` uses `generateKeyPair("RS256")`, `SignJWT` and `createLocalJWKSet` from `jose` to build real tokens:
- a valid token with email → `{ email }`;
- wrong `aud` → throws;
- wrong issuer → throws;
- expired (`exp` in the past) → throws;
- signed by another key → throws;
- `null` token → throws;
- no email claim → throws;
- `devBypassEmail("localhost:8787", "a@b.co")` → `"a@b.co"`;
- `devBypassEmail("127.0.0.1:3000", "a@b.co")` → `"a@b.co"`;
- `devBypassEmail("compound-site.morning-firefly-503d.workers.dev", "a@b.co")` → `null`;
- `devBypassEmail("localhost.evil.com", "a@b.co")` → `null`;
- `devBypassEmail("localhost:8787", "")` → `null`.

The route test mocks `@/server/auth`: `AccessDenied` gives 403 with exactly `{ ok: false }`; staff gets 200 with five numeric timing fields.

- [ ] **Step 3: Run to verify they fail, implement, run to verify they pass**

- [ ] **Step 4: Write `scripts/add-staff.ts`**

`node --env-file=.dev.vars scripts/add-staff.ts <email> <owner|sales|editor>` upserts `{ email: lower-cased, role }` into `users`, validates both arguments, and prints only "added <role>".

**[USER]** Run it with your own email as `owner`. The email never enters git.

- [ ] **Step 5: Security review.** Run the `security-audit` skill in guidance mode on `src/server/auth.ts`, the route and the scripts. Fix confirmed findings, writing a failing test first.

- [ ] **Step 6: Commit:** `feat: Cloudflare Access verification and staff roles`

---

### Task 5: Admin shell and the units status table

**Files:**
- Create: `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/actions.ts` (`"use server"`), `src/components/admin/UnitsTable.tsx`, `src/components/admin/StatusCell.tsx`, `src/lib/admin.ts`
- Test: `tests/lib/admin.test.ts`, `tests/app/admin/actions.test.ts`

**Interfaces:**
- Consumes: `requireStaff`, `AccessDenied`, `withDb`, `listUnits` and `listBuildings` from `@/data`, and `updateTag` from `next/cache`.
- Produces:
  - `parseStatusUpdate(form: FormData, knownCodes: Set<string>): { ok: true; code: string; status: Status } | { ok: false }`, a pure function.
  - `setUnitStatus(prev, form): Promise<{ ok: boolean; code?: string; status?: Status }>`, a server action:
    1. `requireStaff(["owner", "sales", "editor"])`;
    2. `parseStatusUpdate`;
    3. `withDb(db => db.collection("units").updateOne({ code }, { $set: { status, updatedAt: new Date() } }))`;
    4. `updateTag("catalog")`.
    - On `AccessDenied` or bad input it returns `{ ok: false }` and writes nothing.

- [ ] **Step 1: Write the failing tests**

```ts
const known = new Set(["A7A", "B3B"]);
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
it("accepts a known code and status", () => expect(parseStatusUpdate(fd({ code: "A7A", status: "reserved" }), known)).toEqual({ ok: true, code: "A7A", status: "reserved" }));
it("rejects an unknown code", () => expect(parseStatusUpdate(fd({ code: "Z9Z", status: "sold" }), known)).toEqual({ ok: false }));
it("rejects an unknown status", () => expect(parseStatusUpdate(fd({ code: "A7A", status: "free" }), known)).toEqual({ ok: false }));
it("rejects a missing field", () => expect(parseStatusUpdate(fd({ code: "A7A" }), known)).toEqual({ ok: false }));
```

The action test mocks `@/server/auth`, `@/server/db`, `@/data` and `next/cache`:
- `AccessDenied` means no DB call and no `updateTag`;
- a valid update calls `updateOne` with `{ code: "A7A" }` / `$set.status: "reserved"`, then `updateTag("catalog")`, once each;
- bad input means no DB call.

- [ ] **Step 2: Run to verify they fail, implement, run to verify they pass**

- [ ] **Step 3: Build the admin UI.** Load the `impeccable` skill, read `reference/craft-floor.md`, and work in Operate mode.
- **`admin/layout.tsx`:**
  - It owns `<html lang="en" dir="ltr">` with the DESIGN.md fonts and tokens.
  - It calls `requireStaff(["owner","sales","editor"])`. On `AccessDenied` it calls `notFound()`, so the page answers 404 with no admin HTML and no data. A layout can't set 403; the API probe returns 403.
  - It shows a slim header: the logo placeholder, "Admin", and the signed-in email and role.
- **`admin/page.tsx`:** a units table with a building filter (GET), sorted like `/residences`. The columns are Code (in `<Ltr>`), Building, Floor, Layout and Status.
- **Status cell:** a `<select>` of the three statuses with a Save button.
  - It uses `useActionState(setUnitStatus)`, and the button is disabled while pending.
  - "Saved" feedback is shown inline, with `role="status"`.
  - It works without JS (`action` on the form).
  - The target is under 30 s per change (spec §6.2).

- [ ] **Step 4: Verify locally with the dev bypass**

Set `ACCESS_DEV_EMAIL=<seeded owner email>` in `.dev.vars` by appending with `printf`; never read the file.

Run the preview. Check with `playwright-cli` at 1440 and 390 px:
- `/admin` lists 28 units;
- change A7A to Reserved and save: "Saved" appears;
- `/en/b/a/residence/a1?unit=A7A` and `/en/residences?status=reserved` show A7A as Reserved on the next load;
- set A7A back to Available.

Expected: as described, with screenshots `shots/p3-admin-*.png` in the plan workspace.

Then remove `ACCESS_DEV_EMAIL` from the preview command or `.dev.vars` and load `/admin`.
Expected: 404 with no admin content.

- [ ] **Step 5: Commit:** `feat: admin units table with staff-guarded status edits`

---

### Task 6: Run near the database, measure, decide

**Files:**
- Modify: `wrangler.jsonc` (`placement`)
- Create: `docs/spikes/2026-12-03-placement.md`

**Interfaces:**
- Consumes: `GET /api/admin/health/db` (Task 4).
- Produces: a recorded decision that Plan 4 reads: either "placement is enough" or "add the Durable Object connection holder".

- [ ] **Step 1: Baseline.** Deploy without `placement`.
  - **[USER]** Log in at `https://compound-site.morning-firefly-503d.workers.dev/admin` with Google in the in-app browser pane.
  - From that signed-in tab, run `fetch("/api/admin/health/db")` ten times, 2 s apart, through the browser's JavaScript tool, and record `ms`, `connectMs`, `opMs` and `closeMs`.
  - Also record the time to first byte of a cached `/en` load, three times.

- [ ] **Step 2: Region placement.** Add `"placement": { "region": "aws:eu-central-1" }` (the Atlas region), deploy, and repeat Step 1 exactly.

- [ ] **Step 3: Decide and record** in `docs/spikes/2026-12-03-placement.md`: both tables, the medians, and one decision line.
- **Keep region placement** if the median `ms` is ≤ 600 AND the cached `/en` TTFB median is no more than 100 ms worse than the baseline.
- **Remove placement** if TTFB regresses more than that but `ms` is fine without it. That outcome is unlikely.
- **If the median `ms` stays > 600 with placement:** write "Plan 4 adds the Durable Object connection holder (spec §10)". Do not build it here.

- [ ] **Step 4: Commit:** `docs: measure placement near Atlas and record the decision`

---

### Task 7: Exit test, security scan, spec update

**Files:**
- Modify: `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` (§6.1 Google IdP and the `/admin` English decision; §8 WebP above 1,200 px; §15 plan series)

- [ ] **Step 1: Exit test (spec §15, weeks 3–5) on the deployed Worker**

In the signed-in tab:
1. Set A7A to Reserved and note the time.
2. Load `/en/b/a/residence/a1?unit=A7A` and `/ar/residences?status=reserved` in a fresh tab. Both must show Reserved within 60 s, normally on the first load.
3. Set A7A back to Available and confirm the site follows.

Record the timings in the report.

- [ ] **Step 2: Access negative checks on the deployed Worker**

`curl -s -o /dev/null -w "%{http_code}" https://compound-site.morning-firefly-503d.workers.dev/admin` and the same for `/api/admin/health/db`, with no cookie.
Expected: a redirect to the Access login (302) or a 403, and never 200 with admin data.

Send a forged `Cf-Access-Jwt-Assertion: x.y.z` header to `/api/admin/health/db`.
Expected: no admin data.

- [ ] **Step 3: Security scan.** Run the `zap-scan` skill against the deployed workers.dev URL (the user owns it). Fix Critical and High findings that are in our code, with a failing test first where the finding is logic. List the rest in the report.

- [ ] **Step 4: Update the spec** (§6.1, §8, §15) with the user's 2026-12-03 decisions and the renumbered plan series.

- [ ] **Step 5: Whole suite and commit**

Run: `npm test && npx tsc --noEmit && npx eslint src tests scripts --quiet`
Expected: all pass with no output from tsc or eslint.

Commit: `docs: plan 3 exit test, security scan and spec decisions`
