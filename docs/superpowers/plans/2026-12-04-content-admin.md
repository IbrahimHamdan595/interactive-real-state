# Content Admin Implementation Plan (Plan 4 of 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors replace renders, draw building and floor outlines and room dots, and edit buildings, unit types and rooms in English and Arabic. The owner manages staff. Every save shows on the site on the next load (spec §6.2, §6.3, §8; §15 weeks 3–5).

**Architecture:**
- **Media:**
  1. The browser hashes the file and asks a server action for a 5-minute presigned PUT to `{MEDIA_PREFIX}/{sha256}.{ext}`, signed with `aws4fetch`.
  2. It uploads straight to R2.
  3. A second action checks the object (size, type, checksum, `IMAGES.info()`) and records it in `media`.
  4. A public route `GET /media/{key}?w=` reads the original through the `MEDIA` binding and resizes it with the Images binding.
  5. A custom `next/image` loader points media sources at that route and leaves every other image on OpenNext's `/_next/image`.
- **Content:** admin pages read the same cached catalog as the site. Its projections are explicit, so no admin-only field reaches a client component. Every edit is a server action: staff check, validation against the catalog, one MongoDB write with `updatedAt` and `updatedBy`, then `updateTag("catalog")`.
- **Hotspot editor:** one client component draws polygons or dots over the whole image, in the image's pixel coordinates. That is the same `viewBox` space the visitor's `HotspotLayer` uses, so what staff draw is what visitors see.

**Tech Stack:**
- Next.js 16.4: server actions, route handlers, `updateTag`, a custom image loader;
- `@opennextjs/cloudflare`;
- R2, through the S3 API and the Workers binding, with `aws4fetch`;
- the Cloudflare Images binding: `info`, `input().transform().output()`;
- MongoDB Atlas through `withDb`;
- Vitest and `playwright-cli`.

**Spec:** `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` §6, §8, §10, §11, §14 and §15.
- The frontend brief `docs/frontend-brief.md` and `DESIGN.md` bind every screen.
- The Plan 3 ledger `docs/superpowers/plans/2026-12-03-live-data-admin-ledger.md` lists the carried items. Each Plan 4 item is placed in a task below.

**Branch:** `plan-4-content`, from `main` at `0f541cf`.

**Plan series:**

| # | Plan | Covers |
|---|---|---|
| 1 | Foundation | Done |
| 2 | Viewer prototype | Done |
| 3 | Live data and admin login | Done |
| **4** | **Content admin (this plan)** | Media upload to R2, hotspot editor, buildings, unit types and rooms editing, users screen |
| 5 | Leads and alerts | Real enquiry storage, Turnstile, rate limit, 10 KB body limit, email and WhatsApp alerts, retry cron |
| 6 | Content and launch | Amenities and Location content, SEO, analytics, real-render budget, custom domain, workers.dev off, full CSP |

**User decisions (2026-12-04):**
- **What staff can create or delete:** staff edit the buildings, unit types and units that exist, and add or remove floors and rooms inside them. New buildings, unit types and units come from the signed unit list through an import script at content setup (Plan 6).
- **Users screen:** the owner adds staff (email and role), changes roles and removes the `users` row. The Access policy and session revocation stay manual, and the screen shows those steps. There is no Cloudflare API token in the Worker.
- **Images:** uploaded in place. Each image slot has Upload or Replace. There is no media library page, and old R2 objects are never deleted.
- **Languages:** English and Arabic are both required on every name and description.

**[USER] steps:** marked steps need the user's Cloudflare or Google account. Stop, ask, and continue when the user confirms.

## Global Constraints

- **Plan 3's Global Constraints still hold:**
  - All MongoDB access goes through `withDb`, with no module-level `MongoClient` and no database access at build time.
  - There is one cache tag, `catalog`, written only with `updateTag("catalog")` inside server actions.
  - Every admin request and action verifies the Access JWT and the `users` row.
  - The dev bypass works only on `localhost` or `127.0.0.1`, with `ACCESS_DEV_EMAIL` set in `.dev.vars`.
  - NEVER read, cat or print `.dev.vars` or `atlas-credentials.env`.
  - Scripts run as `MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/<name>.ts` and print counts or statuses only.
  - Staff emails are never committed.
- **Plan 2's visitor rules** hold for the two visitor-facing changes here, the image loader and hiding floors that have no outline yet:
  - the brief and the DESIGN.md tokens;
  - logical CSS and `<Ltr>`;
  - en/ar message parity;
  - screen checks at 390 and 1440 px in `/en` and `/ar`.
- **Roles:**

  | Role | Plan 4 admin |
  |---|---|
  | owner | Everything, including the Users screen |
  | editor | Compound, buildings, floors, unit types, rooms, uploads, unit status |
  | sales | Unit status only |

  - Pages call `requireRole([...])` first; a wrong role gets 404.
  - Actions call `requireStaff([...])` before any read or write.
- **Ledger rules (binding):**
  - **All admin writes are server actions.** Next checks their `Origin` against `Host`.
    - The only route handlers are `GET /media/[...key]` (public, read-only) and the existing `GET /api/admin/health/db`.
    - A future route handler that changes data must reject a request whose `Origin` does not match the host, or whose `Sec-Fetch-Site` is present and is not `same-origin`.
  - **No admin-only field reaches the browser:** `updatedAt`, `updatedBy`, and the `media` fields `uploadedBy`, `createdAt` and `size`.
    - The catalog loads with explicit projections (Task 3), and admin client components get slices of that catalog.
    - Upload actions return only `key`, `width` and `height`.
- **Every content write follows this order:**
  1. The staff check.
  2. Input parsed, then checked against the cached catalog.
  3. One `withDb` call, with `updatedAt: new Date()` and `updatedBy: staff.email` in the `$set`, and `matchedCount` checked.
  4. `updateTag("catalog")`, only after a successful write.

  A failed write logs a fixed message and the error name only, never driver messages, emails or input, and returns `{ ok: false }`.
- **Text:**
  - `en` and `ar` are both required and trimmed.
  - Names are at most 80 characters; descriptions at most 600, newlines kept.
  - Form fields are named `<field>_en` and `<field>_ar`.
- **Media (spec §8; these values are fixed):**
  - **Types:** `image/jpeg` → `jpg`, `image/png` → `png`, `image/webp` → `webp`.
  - **Size:** at most 20 MB, which is the Images binding's input limit. At least 1,920 px wide (3,840 recommended), and at most 12,000 px on either side.
  - **Keys:** `{MEDIA_PREFIX}/{sha256 hex}.{ext}`. `MEDIA_PREFIX` is `dev/sample-compound` for this deployment (spec §10: each deployment's R2 prefix).
  - **Presigned PUT:** expires in 300 s, and signs `Content-Type` and `x-amz-checksum-sha256`, so R2 refuses a body that doesn't match the hash.
  - **Serving:** widths 960, 1920 and 3840 only. AVIF only at 960 and only when the browser accepts it; otherwise WebP (spec: WebP above 1,200 px). Quality 75.
  - **Headers:** every served variant carries `Cache-Control: public, max-age=31536000, immutable` and `Vary: Accept`.
  - **Billing:** `IMAGES.info()` is not billed and gives the width and height. Transformations are billed per unique transformation per month, so the route only ever produces 3 widths × 2 formats per key.
  - **Deletion:** R2 objects are never deleted, except an upload that the confirm step rejects.
- **Outlines and dots:**
  - They are stored in the image's pixel coordinates, as today.
  - Outlines are `d` strings of absolute `M`, `L` and `Z` with integer coordinates, written only by `pointsToPath`.
  - A polygon has 3–200 points inside the image.
  - A floor with `d: ""` has no outline yet. A building with no `buildingPaths` entry is not on the aerial.
- **Data shapes:**
  - Document shapes do not change, so no migration is needed; the seed only inserts.
  - The `media` collection is new, unique on `{key}`, with the index created by `scripts/seed.ts`.
  - Server files that plain Node scripts import (`src/server/media.ts`, `src/lib/media.ts`, `src/lib/staff.ts`) use relative `.ts` imports, like `src/server/catalog-docs.ts`.
- **Admin UI:**
  - English only, with the DESIGN.md tokens and fonts, in Operate mode: dense, scannable, no stage or scrims.
  - Controls are at least 44 px, and every control has a label.
  - Codes and numbers sit in `<Ltr>`. Arabic inputs use `lang="ar" dir="rtl"` and IBM Plex Sans Arabic.
  - Each admin page renders `<title>{Page} · Admin</title>` after its guard.
  - Load the `impeccable` skill (Operate mode, `reference/craft-floor.md`) for every UI step.
  - Check each finished screen with `playwright-cli` at 1440 and 390 px, with screenshots `shots/p4-*.png` in the plan workspace (not committed).
- **Dependencies:** `aws4fetch` is the only new one (approved in spec §10). For anything else, ask the user.
- **Security (user CLAUDE.md):**
  - Run `security-audit` on `src/server/{auth,media,content,staff}.ts`, the admin actions and the media route before Task 10 is done.
  - Run `zap-scan` against the deployed workers.dev URL in Task 10.

## Review Focus

1. **A render replaced by one of a different pixel size.**
   - The risk: every outline or dot drawn on the old image lands in the wrong place on the live site at once.
   - Expected: `assignImage` scales the dependent outlines or dots by the size ratio in the same write, and the slot says "Check the outlines" when the shape of the image changed.
   - Pinned by Task 5's `rescale` and `assignImage` tests.
2. **A floor added but not drawn yet, on a published building.**
   - The risk: an empty `d` gives `pathBBox` infinite bounds and breaks the zoom.
   - Expected: the tower and floor routes skip floors with no outline (Task 3 test), and a building can't be published without a tower render and one drawn floor (Task 7 test).
3. **An upload that isn't what it claims.** This covers content that doesn't match the hash in its key, a non-image with an image extension, a file over 20 MB, an image under 1,920 px, and a key outside this site's prefix.
   - Expected: nothing is written to `media`, the object is deleted, and the editor sees a plain message.
   - Pinned by Task 4's `confirmUpload` tests and its live checksum check.
4. **The public media route asked for another width, format, prefix or a traversal key.**
   - The risk: unbounded billable transformations, or serving another site's files.
   - Expected: 404 for anything but this prefix's hash keys at 960, 1920 or 3840.
   - Pinned by Task 4's route tests.
5. **A write by someone who shouldn't make it.**
   - A content or users action posted directly by a sales user writes nothing.
   - A removed staff member's next request gets 404.
   - The owner can't remove or demote themselves, so the site can't be locked out.
   - Pinned by the role tests in Tasks 5–9, and Task 9's self-change test and local removal check.

---

### Task 1: Admin error states during an Atlas outage

**Files:**
- Modify: `src/server/auth.ts`, `src/app/admin/guard.ts`, `src/app/api/admin/health/db/route.ts`
- Create: `src/app/admin/error.tsx`, `src/app/global-error.tsx`
- Test: `tests/server/auth.test.ts`, `tests/app/admin/guard.test.ts` (new), `tests/app/api/admin/health/db/route.test.ts`

**Interfaces:**
- Produces in `src/server/auth.ts`:
  - `class AdminUnavailable extends Error` with `name = "AdminUnavailable"`, exported.
  - `requireStaff(allowed: Role[]): Promise<Staff>`, with the same signature as today.
    - It throws `AccessDenied` for everything about identity: missing Access config, a missing or invalid token, an unknown email, or a role that isn't allowed.
    - It throws `AdminUnavailable` only when the `users` lookup itself fails after a valid token (or the dev bypass). It logs that as `console.error("auth: staff lookup failed", e.name)`.
- Produces in `src/app/admin/guard.ts`:
  - `adminStaff(): Promise<Staff>`, still wrapped in `cache`. `AccessDenied` → `notFound()`; any other error is rethrown to the error boundary.
  - `requireRole(roles: Role[]): Promise<Staff>`. It awaits `adminStaff()`, then calls `notFound()` if the role is not in `roles`. So a request makes one `users` lookup.
- `GET /api/admin/health/db` answers `AdminUnavailable` with 503 `{ ok: false }`.

- [ ] **Step 1: Write the failing tests**

In `tests/server/auth.test.ts`, using the file's token helpers and fake database:
- **`rejects an HS256 token even when the key resolver would accept it`** (ledger):
  - Sign `{ email }` with `alg: "HS256"`, using the right issuer, audience and `exp` and a 32-byte secret.
  - Call `verifyAccessJwt(token, cfg, async () => secret)`.
  - Expect a rejection.
- **Replace `logs a non-AccessDenied failure…` with `a users lookup failure after a valid token is AdminUnavailable, logged by name only`** (ledger: a message with a hostname):
  - The fake database throws `new Error("getaddrinfo ENOTFOUND cluster0.ab12c.mongodb.net")`.
  - Expect `AdminUnavailable`.
  - `console.error` calls equal `[["auth: staff lookup failed", "Error"]]`.
  - `JSON.stringify` of the calls does not contain `mongodb.net`.
- **`a bad token never reaches the database`:** an invalid token while the database is set to fail gives `AccessDenied`, with zero database calls.

In `tests/app/admin/guard.test.ts`, mock `@/server/auth` and `next/navigation`, where `notFound` throws `new Error("NEXT_NOT_FOUND")`:
- `AccessDenied` → `NEXT_NOT_FOUND`.
- `AdminUnavailable` → rejects with `AdminUnavailable`.
- `requireRole(["owner"])` for a sales user → `NEXT_NOT_FOUND`; for an owner it resolves to the staff.

In the health route test: `AdminUnavailable` → status 503 and a body of exactly `{ ok: false }`.

- [ ] **Step 2: Run them to verify they fail, implement, run them to verify they pass**

Run: `npx vitest run tests/server/auth.test.ts tests/app/admin/guard.test.ts tests/app/api/admin/health/db/route.test.ts`
Expected: FAIL, then PASS after the change.

- [ ] **Step 3: Add the two error states**

Read `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md` (the `retry` prop) first. Both files are client components in English. They show no error message, digest or stack.
- **`src/app/admin/error.tsx`** renders inside the admin shell:
  - heading "This page didn't load";
  - text "The database may be unreachable. Try again in a minute.";
  - a "Try again" button that calls `retry()`.
- **`src/app/global-error.tsx`** catches the admin layout's own failure:
  - It owns `<html lang="en">` and `<body>` and imports `./globals.css`.
  - heading "Something went wrong";
  - text "Try again in a minute.";
  - the same button.

- [ ] **Step 4: Verify in the Workers runtime**

With `ACCESS_DEV_EMAIL` set in `.dev.vars` (Plan 3 Task 5), run `npm run preview -- --var MONGODB_URI:mongodb://127.0.0.1:1/`.
Expected:
- `/admin` shows "Something went wrong", with no stack trace in the HTML;
- `curl -s -w " %{http_code}" localhost:8787/api/admin/health/db` prints `{"ok":false} 503`.

Repeat with `--var ACCESS_DEV_EMAIL:` added.
Expected: `/admin` is 404, because identity fails before the database is reached.

- [ ] **Step 5: Commit:** `fix: admin shows an error state instead of 404 when Atlas is down`

---

### Task 2: Finish the units table

**Files:**
- Create: `src/app/fonts.ts`, `src/app/admin/nav.ts`, `src/components/admin/AdminNav.tsx`
- Modify: `src/data/index.ts`, `src/data/catalog.ts`, `src/lib/admin.ts`, `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/actions.ts`, `src/components/admin/StatusCell.tsx`, `src/components/admin/UnitsTable.tsx`, `src/app/[locale]/layout.tsx`
- Test: `tests/lib/admin.test.ts`, `tests/data/catalog.test.ts`, `tests/app/admin/actions.test.ts`, `tests/app/admin/guard-order.test.ts` (new)

**Interfaces:**
- Consumes: `adminStaff` and `requireRole` (Task 1).
- Produces:
  - `@/data` exports `getCatalog(): Promise<Catalog>`, today's cached loader. Admin pages read only through `getCatalog()` and `getProject()`.
  - `listUnitsIn(c, filter, includeUnpublished = false)` in `src/data/catalog.ts`.
  - `parseAdminFilters(sp: Record<string, string | string[] | undefined>, buildings: Building[]): { building?: string; floor?: number }` in `src/lib/admin.ts`. Any known building is accepted, published or not. A floor is accepted only with its building, and only if that building has the floor.
  - `ADMIN_NAV: { href: string; label: string; roles: Role[] }[]` in `src/app/admin/nav.ts`.
    - It starts with `{ href: "/admin", label: "Units", roles: ["owner", "sales", "editor"] }`, and later tasks append their pages.
    - The layout passes the entries for the staff member's role to `AdminNav`, a client component that marks the current page with `aria-current="page"`.
  - `fontVariables: string` in `src/app/fonts.ts`: the three `next/font` variables, used by both layouts.
  - `setUnitStatus` writes `{ status, updatedAt, updatedBy: staff.email }` (ledger audit trail).

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/admin.test.ts: buildings from @/data/mock (A has 8 floors, B 6, C is unpublished with none)
it("keeps a known building and one of its floors", () =>
  expect(parseAdminFilters({ building: "a", floor: "7" }, buildings)).toEqual({ building: "a", floor: 7 }));
it("accepts an unpublished building", () => expect(parseAdminFilters({ building: "c" }, buildings)).toEqual({ building: "c" }));
it("drops what it doesn't know", () => {
  expect(parseAdminFilters({ building: "zzz", floor: "1" }, buildings)).toEqual({});
  expect(parseAdminFilters({ floor: "7" }, buildings)).toEqual({});
  expect(parseAdminFilters({ building: "b", floor: "8" }, buildings)).toEqual({ building: "b" });
});
```

- **`tests/data/catalog.test.ts`:**
  - `lists units of an unpublished building only when asked`: a catalog where C is unpublished and has one type and one unit. By default the unit is left out; with `true` it is listed.
  - `floor summaries skip a unit whose type is missing`: the ledger's `floorSummariesIn` drift test.
- **`tests/app/admin/actions.test.ts`:**
  - Mock `getCatalog` from `@/data` instead of `listUnits`.
  - The write assertion becomes `$set: { status: "reserved", updatedAt: expect.any(Date), updatedBy: "sales@x.co" }`.
  - New test, `logs a catalog read failure by name only` (ledger): `getCatalog` rejects. Expect `{ ok: false }`, `console.error` calls of `[["admin: catalog read failed", "Error"]]`, and no write.
- **`tests/app/admin/guard-order.test.ts`** (ledger: pin the guard order):
  - Mock `@/app/admin/guard`: `adminStaff` and `requireRole` push `"guard"` to a log, or throw `NEXT_NOT_FOUND` while `deny` is set.
  - Mock `@/data`: `getCatalog` and `getProject` push `"read"` and return the mock catalog or project.
  - Mock `@/app/fonts` as `{ fontVariables: "" }`, because `next/font` needs the Next compiler.
  - `rows` is a table of `[name, () => call]`, starting with the admin layout `AdminLayout({ children: null })` and the units page `AdminPage({ searchParams: Promise.resolve({}) })`. Every later task adds its pages to `rows`.

  ```ts
  it.each(rows)("%s checks staff before any read", async (_, call) => {
    await call();
    expect(log[0]).toBe("guard");
  });
  it.each(rows)("%s reads nothing for a denied request", async (_, call) => {
    deny = true;
    await expect(call()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(log).not.toContain("read");
  });
  ```

- [ ] **Step 2: Run them to verify they fail, implement the data, filter and action changes, run them to verify they pass**

Known codes for `parseStatusUpdate` now come from `(await getCatalog()).units`, so units in unpublished buildings can be saved too (ledger).

- [ ] **Step 3: Build the UI changes (ledger units-table items)**
- **`StatusCell`:**
  - The Save button gets `aria-label={`Save ${code}`}`.
  - The select is `disabled` while a save is pending.
  - Enter on the select submits the form with `requestSubmit()`.
  - Controls are `min-h-11` (the density review: 44 px rows).
- **Units page:**
  - The building chips include unpublished buildings, labelled "Building C (unpublished)".
  - Once a building is chosen, a second row of floor chips appears: "All floors", then the floors from high to low, linking to `/admin?building=a&floor=7`.
  - Rows come from `listUnitsIn(catalog, { building, floorMin: floor, floorMax: floor }, true)`.
  - The page renders `<title>Units · Admin</title>`.
- **Layouts:** both use `fontVariables` from `src/app/fonts.ts`. Remove the duplicated `next/font` calls from both. `AdminNav` sits under the admin header.

- [ ] **Step 4: Verify with `playwright-cli` at 1440 and 390 px** (preview with the dev bypass)

Expected:
- `/admin?building=a&floor=7` lists exactly A7A and A7B.
- Tab to A7A's select, change it with the arrow keys and press Enter: "Saved" appears.
- The Save button's accessible name is "Save A7A".
- Set A7A back to Available.

- [ ] **Step 5: Commit:** `feat: units table floor filter, save on Enter, unpublished buildings and updatedBy`

---

### Task 3: Catalog projections, outline geometry and field parsing

**Files:**
- Create: `src/lib/content.ts`
- Modify: `src/server/catalog.ts`, `src/lib/geometry.ts`, `src/data/catalog.ts`
- Test: `tests/server/catalog.test.ts`, `tests/lib/geometry.test.ts`, `tests/lib/content.test.ts` (new), `tests/data/catalog.test.ts`

**Interfaces:**
- **`src/server/catalog.ts`:** `PROJECTIONS: Record<"projects" | "buildings" | "unitTypes" | "units", Record<string, 0 | 1>>`. Each holds `_id: 0` plus exactly the fields of `Project`, `Building`, `UnitType` or `Unit`. `loadCatalog` uses it for all four reads (ledger projection rule).
- **`src/lib/geometry.ts`:**
  - `type Point = { x: number; y: number }`.
  - `pathToPoints(d: string): Point[]`:
    - reads absolute M, L, H, V and Z;
    - `""` → `[]`;
    - other commands throw, as `pathBBox` does today.

    `pathBBox` is rewritten over it.
  - `pointsToPath(points: Point[]): string` → `"M x y L x y … Z"` with rounded integers; `[]` → `""`.
  - `polygonPath(points: unknown, size: { width: number; height: number }): string | null`:
    - `[]` → `""`;
    - an array of 3–200 finite points inside `[0, width] × [0, height]` → `pointsToPath(points)`;
    - anything else → `null`.
  - `scalePath(d: string, sx: number, sy: number): string`.
- **`src/lib/content.ts`:**
  - `TEXT_MAX = { name: 80, description: 600 }`.
  - `l10nField(form: FormData, base: string, max: number): L10n | null`. It reads `${base}_en` and `${base}_ar`, trims both, and needs 1 to `max` characters in each.
  - `intField(form: FormData, name: string, min: number, max: number): number | null`. The trimmed value must be digits with an optional leading `-`, inside the range.
  - `slugify(text: string): string`:
    - lower-case ASCII letters and digits;
    - every other run of characters becomes one `-`;
    - no leading or trailing `-`;
    - at most 40 characters.
- **`src/data/catalog.ts`:** `floorSummariesIn` skips floors whose `d` is `""`. The tower then hides them, and the floor route 404s for them.

- [ ] **Step 1: Write the failing tests** (spec §14 "hotspot path read and write")

```ts
const size = { width: 3840, height: 2160 };
const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
it("reads and writes an outline", () => {
  expect(pathToPoints("M 760 560 H 1480 V 1720 H 760 Z")).toEqual([{ x: 760, y: 560 }, { x: 1480, y: 560 }, { x: 1480, y: 1720 }, { x: 760, y: 1720 }]);
  expect(pointsToPath([{ x: 1.4, y: 2.6 }, { x: 10, y: 2 }, { x: 10, y: 20 }])).toBe("M 1 3 L 10 2 L 10 20 Z");
  expect(pathToPoints(pointsToPath(tri))).toEqual(tri);
});
it("an empty outline has no points", () => {
  expect(pathToPoints("")).toEqual([]);
  expect(pointsToPath([])).toBe("");
});
it("validates an outline against the image", () => {
  expect(polygonPath([], size)).toBe("");
  expect(polygonPath([{ x: 0, y: 0 }, { x: 3840, y: 0 }, { x: 3840, y: 2160 }], size)).toBe("M 0 0 L 3840 0 L 3840 2160 Z");
  for (const bad of [tri.slice(0, 2), [{ x: -1, y: 0 }, ...tri.slice(1)], [...tri.slice(0, 2), { x: 5, y: 2161 }],
    [{ x: NaN, y: 0 }, ...tri.slice(1)], Array(201).fill({ x: 1, y: 1 }), "M 0 0", null])
    expect(polygonPath(bad, size)).toBeNull();
});
it("scales an outline", () => expect(scalePath("M 100 200 L 300 200 L 300 400 Z", 2, 0.5)).toBe("M 200 100 L 600 100 L 600 200 Z"));
```

- **`tests/lib/content.test.ts`:**
  - `reads both languages, trimmed`: `{ name_en: " Tower A ", name_ar: " البرج أ " }` → `{ en: "Tower A", ar: "البرج أ" }`.
  - `refuses %s`: an empty Arabic field, a whitespace-only English field, 81 characters, and a missing pair each → `null`.
  - `intField`:
    - `"3"` → 3 and `" 4 "` → 4;
    - `"-1"` with `min` 0 → `null`;
    - `"2.5"`, `"1e3"` and `""` → `null`.
  - `slugify`:
    - `"Master Bedroom"` → `"master-bedroom"`;
    - `"  Living / Dining "` → `"living-dining"`;
    - `"الشرفة"` → `""`.
- **`tests/server/catalog.test.ts`:**
  - `projects exactly the fields the site types declare`. For each collection, `Object.keys(PROJECTIONS[c])` without `_id`, sorted, equals the sorted keys of the matching mock document: `project`, `buildings[0]`, `unitTypes[0]` and `units[0]`. Also `_id` is `0`, and neither `updatedAt` nor `updatedBy` is a key.
  - Update the existing `reads the four collections…` test to expect `PROJECTIONS[name]` for each read.
- **`tests/data/catalog.test.ts`:** `floor summaries skip floors with no outline yet`.

- [ ] **Step 2: Run them to verify they fail, implement, run them to verify they pass**

Run: `npm test`
Expected: PASS, with today's `pathBBox` tests unchanged.

- [ ] **Step 3: Commit:** `feat: explicit catalog projections, outline read and write, content field parsing`

---

### Task 4: R2 media: presigned upload, confirm, and resized serving

**Files:**
- Create: `src/lib/media.ts`, `src/lib/image-loader.ts`, `src/server/media.ts`, `src/app/admin/media-actions.ts`, `src/app/media/[...key]/route.ts`, `r2-media-cors.json`
- Modify: `wrangler.jsonc`, `cloudflare-env.d.ts` (regenerated), `next.config.ts`, `.dev.vars.example`, `package.json`, `scripts/seed.ts`
- Test: `tests/lib/media.test.ts`, `tests/lib/image-loader.test.ts`, `tests/server/media.test.ts`, `tests/app/media/route.test.ts`

**Interfaces:**
- **`src/lib/media.ts`** (pure, safe in the browser):
  - `MEDIA_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const` and `type MediaType = keyof typeof MEDIA_TYPES`.
  - `MAX_UPLOAD_BYTES = 20 * 1024 * 1024`, `MIN_WIDTH = 1920`, `MAX_SIDE = 12000`, `MEDIA_WIDTHS = [960, 1920, 3840] as const`.
  - `mediaKey(prefix: string, sha256: string, type: MediaType): string`.
  - `isMediaKey(key: string, prefix: string): boolean`: exactly `{prefix}/{64 lower-case hex}.{jpg|png|webp}`.
  - `mediaWidth(width: number): 960 | 1920 | 3840`: the smallest served width at or above `width`, else 3840.
  - `mediaFormat(accept: string | null, width: number): "image/avif" | "image/webp"`.
  - `hexToBase64(hex: string): string`: the checksum header value.
  - `type UploadError = "missing" | "too-large" | "not-an-image" | "too-small" | "checksum"`.
  - `UPLOAD_ERRORS: Record<UploadError, string>`:
    - missing: "The upload didn't arrive. Try again."
    - too-large: "This file is too big. Use an image under 20 MB and under 12,000 px on each side."
    - not-an-image: "This file isn't a JPEG, PNG or WebP image."
    - too-small: "This image is narrower than 1,920 px. Upload the full render (3,840 px wide)."
    - checksum: "The file changed on the way. Try again."
- **`src/lib/image-loader.ts`** (`'use client'`, as Next's `loaderFile` docs require for the App Router). Its default export is `imageLoader({ src, width, quality }: ImageLoaderProps): string`:
  - `/media/` sources → `${src}?w=${mediaWidth(width)}`.
  - Other sources under `next dev` → `${src}?w=${width}`. Next's own optimizer is off with a custom loader.
  - Other sources otherwise → `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`. OpenNext's worker still serves that path from the static assets, before Next runs.
- **`src/server/media.ts`:**
  - `type MediaEnv = { MEDIA: R2Bucket; IMAGES: ImagesBinding; MEDIA_PREFIX: string; MEDIA_BUCKET: string; R2_ACCOUNT_ID: string; R2_ACCESS_KEY_ID?: string; R2_SECRET_ACCESS_KEY?: string }`.
  - `presignPut(o: { accountId: string; bucket: string; key: string; contentType: MediaType; checksum: string; accessKeyId: string; secretAccessKey: string }): Promise<string>`. It uses `new AwsClient({ service: "s3", region: "auto", … }).sign(new Request(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}?X-Amz-Expires=300`, { method: "PUT", headers: { "Content-Type": contentType, "x-amz-checksum-sha256": checksum } }), { aws: { signQuery: true, allHeaders: true } })`.
  - `startUploadFor(input: unknown, env: MediaEnv): Promise<{ ok: true; key: string; url: string } | { ok: false }>`:
    - The input must be `{ contentType: MediaType; size: 1…MAX_UPLOAD_BYTES; sha256: /^[0-9a-f]{64}$/ }`.
    - Missing signing keys → `console.error("media: R2 signing keys are not set")` and `{ ok: false }`.
  - `confirmUpload(key: string, uploadedBy: string, env: MediaEnv): Promise<{ ok: true; key: string; width: number; height: number } | { ok: false; error: UploadError }>`. It checks in this order:
    1. A key not under the prefix → `missing`, with no bucket call.
    2. `MEDIA.head(key)` is null → `missing`.
    3. Size over 20 MB → `too-large`.
    4. A stored content type outside `MEDIA_TYPES`, or one that doesn't match the key's extension → `not-an-image`.
    5. `checksums.sha256` absent, or different from the key's hash → `checksum`.
    6. `IMAGES.info((await MEDIA.get(key)).body)` throws, or its `format` is outside `MEDIA_TYPES` → `not-an-image`.
    7. Width under 1,920 → `too-small`.
    8. Either side over 12,000 → `too-large`.

    Every rejection after step 2 deletes the object. On success it upserts with `media.updateOne({ key }, { $setOnInsert: { key, contentType, width, height, size, uploadedBy, createdAt } }, { upsert: true })`.
  - `serveMedia(key: string, width: number, accept: string | null, env: MediaEnv): Promise<Response>`:
    - 404 unless `isMediaKey(key, prefix)` and `width` is one of `MEDIA_WIDTHS`;
    - 404 when the object is missing;
    - otherwise `IMAGES.input(body).transform({ width, fit: "scale-down" }).output({ format: mediaFormat(accept, width), quality: 75 })`, returned with the cache headers;
    - a transform failure → 502 with an empty body, logged as `"media: transform failed", e.name`.
- **`src/app/admin/media-actions.ts`** (`"use server"`):
  - `startUpload(input: { contentType: string; size: number; sha256: string })`;
  - `finishUpload(key: string)`.

  Each calls `requireStaff(["owner", "editor"])` first, then the server function above, with the environment from `getCloudflareContext().env`.
- **`src/app/media/[...key]/route.ts`:** `GET(request, ctx: RouteContext<"/media/[...key]">)` returns `serveMedia(params.key.join("/"), Number(url.searchParams.get("w")), request.headers.get("accept"), env)`.

- [ ] **Step 1: Create the bucket and its CORS policy**

Run: `npx wrangler r2 bucket create compound-site-media`

Create `r2-media-cors.json`:

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://compound-site.morning-firefly-503d.workers.dev", "http://localhost:8787", "http://127.0.0.1:8787", "http://127.0.0.1:3000"],
        "methods": ["PUT"],
        "headers": ["content-type", "x-amz-checksum-sha256"]
      },
      "maxAgeSeconds": 3600
    }
  ]
}
```

Run: `npx wrangler r2 bucket cors set compound-site-media --file r2-media-cors.json`, then `npx wrangler r2 bucket cors list compound-site-media`.
Expected: the one PUT rule is listed.

- [ ] **Step 2: [USER] Signing keys and the Access paths**
  1. In the Cloudflare dashboard, go to R2 → Manage API tokens, and create a token with **Object Read & Write** on the bucket `compound-site-media` only.
  2. Run `npx wrangler secret put R2_ACCESS_KEY_ID` and `npx wrangler secret put R2_SECRET_ACCESS_KEY` with the token's values.
  3. Add the same two lines to `.dev.vars` yourself. Claude never reads that file.
  4. **Plan 3 ledger:** in the Access app **Compound admin**, change the destinations to `admin*` and `api/admin*`, so `/admin.rsc` and the prefetch paths of the new admin pages are behind Access too.

- [ ] **Step 3: Configure**
- **`wrangler.jsonc`:**
  - add `{ "binding": "MEDIA", "bucket_name": "compound-site-media", "remote": true }` to `r2_buckets`;
  - set `"remote": true` on `images`;
  - add the vars `"MEDIA_PREFIX": "dev/sample-compound"`, `"MEDIA_BUCKET": "compound-site-media"` and `"R2_ACCOUNT_ID": "deb472af32e0ff08a1a45c74a7594c60"`.

  `remote` affects local development only: `next dev` and `preview` then use the real bucket and the full Images API.
- Run `npm i aws4fetch`, then `npm run cf-typegen`.
- **`.dev.vars.example`:** add `R2_ACCESS_KEY_ID=` and `R2_SECRET_ACCESS_KEY=`.
- **`next.config.ts`:** `images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts", formats: […], deviceSizes: [960, 1920, 3840] }`, keeping today's `formats` and `deviceSizes`.
- **`scripts/seed.ts`:** also create `media {key}` unique.

  Run: `MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/seed.ts`
  Expected: today's counts and `inserted 0`.

- [ ] **Step 4: Write the failing tests**

```ts
const sha = "a".repeat(64), prefix = "dev/sample-compound";
it("builds and recognises keys under this site's prefix only", () => {
  expect(mediaKey(prefix, sha, "image/jpeg")).toBe(`${prefix}/${sha}.jpg`);
  expect(isMediaKey(`${prefix}/${sha}.webp`, prefix)).toBe(true);
  for (const k of [`other/x/${sha}.jpg`, `${prefix}/${sha}.gif`, `${prefix}/${sha.slice(1)}.jpg`, `${prefix}/../${sha}.jpg`, `${prefix}/${sha}.jpg/x`, `${prefix}/${sha.toUpperCase()}.jpg`])
    expect(isMediaKey(k, prefix)).toBe(false);
});
it("rounds any width up to a served one", () => expect([1, 960, 961, 3840, 5000].map(mediaWidth)).toEqual([960, 960, 1920, 3840, 3840]));
it("serves AVIF only at 960 and only when accepted", () => {
  expect(mediaFormat("image/avif,image/webp,*/*", 960)).toBe("image/avif");
  expect(mediaFormat("image/avif,image/webp,*/*", 1920)).toBe("image/webp");
  expect(mediaFormat("image/webp,*/*", 960)).toBe("image/webp");
  expect(mediaFormat(null, 960)).toBe("image/webp");
});
it("loads media from the media route at a served width", () =>
  expect(imageLoader({ src: `/media/${prefix}/${sha}.jpg`, width: 1080 })).toBe(`/media/${prefix}/${sha}.jpg?w=1920`));
it("loads other images through /_next/image in production", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(imageLoader({ src: "/placeholders/aerial.png", width: 960, quality: 75 })).toBe("/_next/image?url=%2Fplaceholders%2Faerial.png&w=960&q=75");
});
it("presigns a 5-minute PUT that pins the type and the checksum", async () => {
  const url = new URL(await presignPut({ accountId: "acc", bucket: "b", key: `${prefix}/${sha}.jpg`, contentType: "image/jpeg", checksum: hexToBase64(sha), accessKeyId: "AKID", secretAccessKey: "s" }));
  expect(url.origin).toBe("https://acc.r2.cloudflarestorage.com");
  expect(url.pathname).toBe(`/b/${prefix}/${sha}.jpg`);
  expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
  expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-type;host;x-amz-checksum-sha256");
});
```

- **`startUploadFor` refuses** a GIF, size 0, size `MAX_UPLOAD_BYTES + 1`, an upper-case or 63-character hash, and missing signing keys. Each gives `{ ok: false }`.
- **`confirmUpload`**, with a fake bucket (`head`, `get` and `delete` recorded), fake `IMAGES.info` and a fake `media` collection:
  - **Success:** size 5,000,000, `image/jpeg`, a matching checksum, and info `{ format: "image/jpeg", width: 3840, height: 2160 }`. It resolves `{ ok: true, key, width: 3840, height: 2160 }`, makes one upsert with `uploadedBy: "ed@x.co"` and `createdAt: expect.any(Date)`, and no delete.
  - **`it.each` rejections** (each writes nothing to `media`):

    | Case | Error | Object deleted |
    |---|---|---|
    | `head` null | `missing` | no |
    | 20 MB + 1 byte | `too-large` | yes |
    | `.png` key with stored `image/jpeg` | `not-an-image` | yes |
    | checksum mismatch | `checksum` | yes |
    | `info` throws | `not-an-image` | yes |
    | `info` format `image/gif` | `not-an-image` | yes |
    | width 1919 | `too-small` | yes |
    | height 12001 | `too-large` | yes |

  - **A key outside the prefix** → `missing`, with zero bucket calls.
- **`tests/app/media/route.test.ts`**, mocking `getCloudflareContext`:
  - width 500, a key outside the prefix, and a missing object each give 404. The first two make no bucket call.
  - A valid request transforms with `{ width: 960, fit: "scale-down" }` and outputs `image/avif` when `Accept` has AVIF. The response has `cache-control: public, max-age=31536000, immutable` and `vary: Accept`.

- [ ] **Step 5: Run them to verify they fail, implement, run them to verify they pass**

- [ ] **Step 6: Verify in the Workers runtime** (`npm run preview`)
1. **The visitor site still loads its images.**
   - Every placeholder image on `/en`, `/en/b/a` and `/en/b/a/residence/a1` loads, with no 4xx in the network log.
   - `/_next/image?url=%2Fplaceholders%2Faerial.png&w=960&q=75` returns 200.
2. **R2 enforces the checksum.** Write a scratch script in the plan workspace (not committed) that imports `presignPut`, `mediaKey` and `hexToBase64`, and does two PUTs:
   - It PUTs `public/placeholders/aerial.png` to its own key, with its own checksum.
   - It PUTs `public/placeholders/tower-a.png` to the same key, signed with aerial's checksum.

   It prints only the two status codes.
   Run: `MEDIA_PREFIX=dev/sample-compound R2_ACCOUNT_ID=deb472af32e0ff08a1a45c74a7594c60 node --env-file=.dev.vars <workspace>/presign-check.ts`
   Expected: `200`, then a 4xx. If R2 accepts the second PUT, stop and report: the checksum header is not enforced, and the Task 5 design needs the confirm step to hash the object instead.
3. **The route serves only what it should.** With `KEY=dev/sample-compound/<aerial sha256>.png`:
   - `curl -sI -H 'Accept: image/avif,image/webp' "localhost:8787/media/$KEY?w=960"` → 200, `content-type: image/avif`, the immutable `cache-control`;
   - `?w=1920` → `image/webp`;
   - `?w=500` → 404;
   - `/media/other/x/<same sha>.png?w=960` → 404.

- [ ] **Step 7: Commit:** `feat: R2 media storage, presigned uploads and resized serving`

---

### Task 5: Upload in place, and the Compound page

**Files:**
- Create: `src/components/admin/useUpload.ts`, `src/components/admin/ImageSlot.tsx`, `src/server/content.ts`, `src/app/admin/content-actions.ts`, `src/app/admin/compound/page.tsx`
- Modify: `src/lib/content.ts`, `src/app/admin/nav.ts`
- Test: `tests/lib/content.test.ts`, `tests/server/content.test.ts` (new), `tests/app/admin/content-actions.test.ts` (new), `tests/app/admin/guard-order.test.ts`

**Interfaces:**
- Consumes:
  - `startUpload`, `finishUpload`, `isMediaKey`, `UPLOAD_ERRORS` and `MEDIA_TYPES` (Task 4);
  - `scalePath` (Task 3);
  - `getCatalog` and `requireRole` (Tasks 1–2).
- Produces:
  - **In `src/lib/content.ts`:**
    - `type Slot = { kind: "aerial" } | { kind: "tower"; building: string } | { kind: "cutaway"; building: string; type: string } | { kind: "room"; building: string; type: string; room: string }`.
    - `slotExists(c: Catalog, slot: Slot): boolean`.
    - `rescale(old: Render | null, next: { width: number; height: number }): { sx: number; sy: number } | null`. It is null for a first image or the same size.
  - **In `src/server/content.ts`:** `assignImage(slot: Slot, key: string, by: string): Promise<{ ok: true; resized: boolean; aspectChanged: boolean } | { ok: false }>`, in one `withDb`:
    - It reads the `media` document by key; a missing document gives `{ ok: false }`. It also reads the slot's current render.
    - It writes `{ src: "/media/" + key, width, height }`.
    - When `rescale` is not null, the same `$set` also scales the coordinates that depend on the image:
      - aerial → every `project.buildingPaths[].d`, through `scalePath`;
      - tower → every `floors[].d`;
      - cutaway → every room's `dotX` and `dotY`, rounded;
      - a room still → nothing.
    - A room still is written through `rooms.$[r].image` with `arrayFilters: [{ "r.slug": room }]`.
    - `aspectChanged` is true when `|sx − sy| > 0.01`.
  - **In `src/app/admin/content-actions.ts`** (`"use server"`): `setImage(slot: Slot, key: string)`. It calls `requireStaff(["owner", "editor"])`, then checks `slotExists(await getCatalog(), slot)` and `isMediaKey(key, MEDIA_PREFIX)`, then `assignImage`, then `updateTag("catalog")`.
  - **`useUpload(): { upload(file: File): Promise<{ ok: true; key: string } | { ok: false; message: string }>; progress: number | null }`.** It:
    1. checks the type and size before hashing;
    2. hashes with `crypto.subtle.digest("SHA-256", …)`;
    3. calls `startUpload`;
    4. PUTs with `XMLHttpRequest`, sending `Content-Type` and `x-amz-checksum-sha256` and reporting progress from `upload.onprogress`;
    5. calls `finishUpload`.

    Any other failure gives "Upload failed. Try again."
  - **`ImageSlot({ label, render, assign }: { label: string; render: Render | null; assign: (key: string) => Promise<…> })`** shows:
    - the thumbnail and its size (`3840 × 2160`);
    - an Upload or Replace file input with `accept="image/jpeg,image/png,image/webp"`;
    - "Uploading 42%";
    - the `UPLOAD_ERRORS` copy;
    - "Saved";
    - after an aspect change: "The new image has a different shape. Check the outlines."

    It calls `router.refresh()` after a save.
  - **`/admin/compound`:** `requireRole(["owner", "editor"])`, then the aerial `ImageSlot` with `assign={setImage.bind(null, { kind: "aerial" })}`.
  - **`ADMIN_NAV`** gains `{ href: "/admin/compound", label: "Compound", roles: ["owner", "editor"] }`.

- [ ] **Step 1: Write the failing tests**

```ts
it("rescale is null for a first image or the same size", () => {
  expect(rescale(null, { width: 3840, height: 2160 })).toBeNull();
  expect(rescale({ src: "x", width: 3840, height: 2160 }, { width: 3840, height: 2160 })).toBeNull();
});
it("rescale gives the ratio per axis", () =>
  expect(rescale({ src: "x", width: 1920, height: 1080 }, { width: 3840, height: 2160 })).toEqual({ sx: 2, sy: 2 }));
it("assignImage sets the tower and scales its floor outlines in one write", async () => {
  // fake db: media { width: 3840, height: 2160 }; building a: tower 1920×1080, floors [{ number: 1, d: "M 10 10 L 20 10 L 20 20 Z" }]
  await expect(assignImage({ kind: "tower", building: "a" }, key, "ed@x.co")).resolves.toEqual({ ok: true, resized: true, aspectChanged: false });
  expect(db.updates).toEqual([[{ slug: "a" }, { $set: {
    tower: { src: `/media/${key}`, width: 3840, height: 2160 },
    floors: [{ number: 1, d: "M 20 20 L 40 20 L 40 40 Z" }],
    updatedAt: expect.any(Date), updatedBy: "ed@x.co" } }]]);
});
```

- **`slotExists`** with the mock catalog:
  - aerial → true;
  - tower `a` → true; `zzz` → false;
  - cutaway `a/a1` → true; `a/b1` → false;
  - room `a/a1/living` → true; `a/a1/terrace` → false.
- **`assignImage`:**
  - a cutaway scales room dots;
  - a room still uses `arrayFilters`;
  - a missing `media` document gives `{ ok: false }` with no write.
- **`setImage`:**
  - it checks for `["owner", "editor"]`;
  - `AccessDenied` → no write and no `updateTag`;
  - a slot not in the catalog, or a key outside the prefix → no `assignImage`;
  - success → `updateTag("catalog")` once.
- **`guard-order` rows:** the compound page.

- [ ] **Step 2: Run them to verify they fail, implement the server and action code, run them to verify they pass**

- [ ] **Step 3: Build `useUpload`, `ImageSlot` and `/admin/compound`** (impeccable, Operate)

- [ ] **Step 4: Verify with `playwright-cli`** (preview with the dev bypass as owner, 1440 and 390 px). Make the test files in the plan workspace with `sips`. Expected:
1. **Upload the aerial.** Upload `public/placeholders/aerial.png`: "Saved" appears and the thumbnail comes from `/media/…`. On `/en`, the aerial's `srcset` points at `/media/…?w=` and the page looks the same.
2. **A smaller copy rescales the outlines.** Upload a 1920 × 1080 copy (`sips -Z 1920`): "Saved", with no shape warning. The building outlines on `/en` still sit on the buildings, because they were scaled by 0.5. Re-upload the full-size file.
3. **A small image is refused.** A 1000 px copy shows the "narrower than 1,920 px" message.
4. **A non-image is refused and deleted.** A text file renamed `x.jpg` shows "isn't a JPEG, PNG or WebP". `npx wrangler r2 object get compound-site-media/dev/sample-compound/<its sha256>.jpg --remote --pipe` then fails, because the object was deleted.

If `preview` cannot reach the remote bindings, run these checks on the deployed Worker in Task 10 instead, and say so in the report.

- [ ] **Step 5: Commit:** `feat: upload renders in place, with outlines rescaled; compound aerial slot`

---

### Task 6: Hotspot editor and building outlines

**Files:**
- Create: `src/lib/hotspots.ts`, `src/components/admin/HotspotEditor.tsx`
- Modify: `src/server/content.ts`, `src/app/admin/content-actions.ts`, `src/app/admin/compound/page.tsx`
- Test: `tests/lib/hotspots.test.ts` (new), `tests/server/content.test.ts`, `tests/app/admin/content-actions.test.ts`

**Interfaces:**
- Consumes: `Point`, `pathToPoints`, `polygonPath` and `pointsToPath` (Task 3).
- Produces:
  - **In `src/lib/hotspots.ts`** (pure):
    - `type Shape = { id: string; points: Point[] }`.
    - `toImagePoint(client: Point, box: { left: number; top: number; width: number; height: number }, size: { width: number; height: number }): Point`. It scales into image pixels, rounds, and clamps to the image.
    - `parseOutlines(input: unknown, ids: Set<string>, size): { id: string; d: string }[] | null`. Every id must be known and unique, and every shape goes through `polygonPath`; an empty shape gives `d: ""`. Anything else → `null`.
    - `parseDots(input: unknown, ids: Set<string>, size): { id: string; x: number; y: number }[] | null`. Each shape needs exactly one point inside the image, rounded.
  - **`HotspotEditor({ render, mode, shapes, save }: { render: Render; mode: "polygons" | "dots"; shapes: { id: string; label: string; points: Point[] }[]; save: (shapes: Shape[]) => Promise<{ ok: boolean }> })`**, a client component.
  - **In `src/server/content.ts`:** `updateBuildingOutlines(outlines: { id: string; d: string }[], by: string)`. It writes `$set: { buildingPaths, updatedAt, updatedBy }` on the project, leaving out empty outlines.
  - **Action `saveBuildingOutlines(shapes: unknown)`:** owner or editor, then `parseOutlines(shapes, building slugs, project.aerial)`, then the write, then `updateTag`.

**Editor behaviour (spec §6.2 A-03):**
- **Layout:**
  - The whole image sits in a box with its own aspect ratio, so nothing is cropped: `<Image fill className="object-contain">`, with an `<svg viewBox="0 0 {width} {height}">` on top.
  - A side list shows every shape with "drawn" or "not drawn".
  - The selected shape uses the visitor's active style (`fill-accent/25 stroke-accent`, `vectorEffect="non-scaling-stroke"`); the others use a thin `stroke-text/60`.
- **Points** are HTML `<button>`s positioned in percent over the box, like `RoomDots`. Each shows 12 px with a 44 px hit area and has a label such as `aria-label="Point 3 of Floor 7"`.
- **Polygons:**
  - A click on the image adds a point to the selected shape while it is open.
  - Clicking the shape's first point, or "Close outline", closes it once it has 3 or more points.
  - Dragging a point moves it, using pointer capture and `toImagePoint`.
  - Delete or Backspace on a focused point, or "Delete point", removes it. A closed outline left with fewer than 3 points opens again.
  - "Clear" empties the selected shape.
  - Saved outlines load as closed shapes.
- **Dots:** a click places the selected room's dot, and dragging moves it.
- **Save:**
  - Save sends every shape.
  - It is disabled while any shape has points but is not closed, with the message "Close or clear {label} before saving."
  - "Unsaved changes" shows until a save succeeds, and `beforeunload` warns while changes are unsaved.

- [ ] **Step 1: Write the failing tests**

```ts
const size = { width: 3840, height: 2160 };
const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
it("maps a click to image pixels, clamped", () => {
  const box = { left: 100, top: 50, width: 960, height: 540 };
  expect(toImagePoint({ x: 580, y: 320 }, box, size)).toEqual({ x: 1920, y: 1080 });
  expect(toImagePoint({ x: 0, y: 9999 }, box, size)).toEqual({ x: 0, y: 2160 });
});
it("parses outlines: known ids, closed polygons or empty", () => {
  const ids = new Set(["a", "b"]);
  expect(parseOutlines([{ id: "a", points: tri }, { id: "b", points: [] }], ids, size))
    .toEqual([{ id: "a", d: "M 0 0 L 10 0 L 10 10 Z" }, { id: "b", d: "" }]);
  for (const bad of [[{ id: "z", points: tri }], [{ id: "a", points: tri.slice(0, 2) }], [{ id: "a", points: tri }, { id: "a", points: tri }], "x", null])
    expect(parseOutlines(bad, ids, size)).toBeNull();
});
```

- **`parseDots`:**
  - one point inside the image → `{ id, x, y }`, rounded;
  - zero points, two points, or a point outside the image → `null`.
- **`updateBuildingOutlines`:** writes `buildingPaths` without the empty outlines, plus `updatedAt` and `updatedBy`.
- **`saveBuildingOutlines`:**
  - it checks for `["owner", "editor"]`;
  - bad input → no write and no `updateTag`;
  - success → `updateTag("catalog")` once.

- [ ] **Step 2: Run them to verify they fail, implement, run them to verify they pass**

- [ ] **Step 3: Build `HotspotEditor`, and add it under the aerial slot** (impeccable, Operate)

The aerial editor gets `shapes` = the buildings by `sortOrder`, each `{ id: slug, label: name.en, points: pathToPoints(its buildingPaths entry's d ?? "") }`.

- [ ] **Step 4: Verify with `playwright-cli` at 1440 px** (preview, dev bypass). Expected:
- Drag one corner of Building B's outline and save. After a reload the corner stays put, and on `/en` B's outline is at the new place and still opens B.
- A new outline with two points disables Save and shows the message.
- Tab to a point and press Delete: the point goes.
- Put B's corner back. The original values are in `src/data/mock.ts`.

- [ ] **Step 5: Commit:** `feat: hotspot editor, and building outlines on the aerial`

---

### Task 7: Buildings and floors

**Files:**
- Create: `src/app/admin/buildings/page.tsx`, `src/app/admin/buildings/[building]/page.tsx`, `src/components/admin/BuildingForm.tsx`, `src/components/admin/FloorList.tsx`
- Modify: `src/lib/content.ts`, `src/server/content.ts`, `src/app/admin/content-actions.ts`, `src/app/admin/nav.ts`
- Test: `tests/lib/content.test.ts`, `tests/server/content.test.ts`, `tests/app/admin/content-actions.test.ts`, `tests/app/admin/guard-order.test.ts`

**Interfaces:**
- Consumes: `l10nField`, `intField`, `PROJECTIONS`, `ImageSlot`, `HotspotEditor`, `parseOutlines` and `setImage`.
- Produces:
  - **In `src/lib/content.ts`:**
    - `parseBuildingDetails(form: FormData): { name: L10n; sortOrder: number; published: boolean } | null`. It reads `name_*` (up to 80 characters), `sortOrder` (0–999), and `published` as `form.get("published") === "on"`.
    - `canPublish(b: Building): boolean`: the building has a tower, and at least one floor has a non-empty `d`.
  - **In `src/server/content.ts`:**
    - `updateBuilding(slug, details, by): Promise<{ ok: true } | { ok: false; error?: "publish-incomplete" }>`, in one `withDb`. It reads the building with `PROJECTIONS.buildings`. Publishing one that fails `canPublish` gives `publish-incomplete` with no write. Otherwise it writes `$set: { name, sortOrder, published, updatedAt, updatedBy }`.
    - `insertFloor(slug, number, by)`: `updateOne({ slug, "floors.number": { $ne: number } }, { $push: { floors: { number, d: "" } }, $set: { updatedAt, updatedBy } })`. A `matchedCount` of 0 gives `{ ok: false, error: "floor-exists" }`.
    - `deleteFloor(slug, number, by)`: `units.countDocuments({ building: slug, floor: number })` above 0 gives `floor-has-units`. Otherwise `$pull: { floors: { number } }`.
    - `updateFloorOutlines(slug, outlines, by)`, in one `withDb`: it reads the floors, replaces `d` by number (`id` is `String(number)`), and writes `$set: { floors, updatedAt, updatedBy }`.
  - **Actions** (owner or editor, `updateTag` on success):
    - `saveBuilding(slug, prev, form)`;
    - `addFloor(slug, prev, form)`, where `number` is `intField(form, "number", -5, 200)`;
    - `removeFloor(slug, prev, form)`;
    - `saveFloorOutlines(slug, shapes)`, using `parseOutlines` with the building's floor numbers and the tower's size. It is refused while the building has no tower.
  - **Copy:**
    - publish-incomplete: "Add a tower render and draw at least one floor before publishing."
    - floor-exists: "That floor already exists."
    - floor-has-units: "This floor has units, so it can't be removed."
    - invalid details: "Fill in the English and Arabic name (up to 80 characters) and a sort order from 0 to 999."
    - invalid floor: "Enter a floor number from -5 to 200."
  - **Pages:**
    - **`/admin/buildings`** is a table: the name, the slug in `<Ltr>`, Published or Unpublished, floors drawn ("6 of 8"), and an Edit link.
    - **`/admin/buildings/[building]`** 404s for an unknown slug. It holds:
      - `BuildingForm`: the name in English and Arabic, the sort order, a Published checkbox and Save;
      - the tower `ImageSlot` (`{ kind: "tower", building }`);
      - `FloorList`: floors from high to low, each with "drawn" or "not drawn" and a Remove button, plus an "Add floor" number input;
      - the floor `HotspotEditor`, once there is a tower, with labels such as "Floor 7";
      - a link to `/en/b/{slug}`.
  - **`ADMIN_NAV`** gains `{ href: "/admin/buildings", label: "Buildings", roles: ["owner", "editor"] }`.

- [ ] **Step 1: Write the failing tests**
- **`parseBuildingDetails`:** valid input parses; a missing Arabic name → `null`; sort order 1000 → `null`; an unticked box gives `published: false`.
- **`canPublish`:** no tower → false; every floor `""` → false; a tower and one drawn floor → true.
- **`updateBuilding`:** `publish-incomplete` writes nothing; a valid save `$set`s exactly name, sort order, published, `updatedAt` and `updatedBy`.
- **`insertFloor`:** the filter holds `"floors.number": { $ne: 9 }` and pushes `{ number: 9, d: "" }`; a `matchedCount` of 0 → `floor-exists`.
- **`deleteFloor`:** units on the floor → `floor-has-units` with no `$pull`; no units → `$pull: { floors: { number: 9 } }`.
- **`updateFloorOutlines`:** changes only `d`, keeping every floor's number and order.
- **Each action:** the role list is `["owner", "editor"]`; a denial gives no write and no tag; an invalid form gives no write; success gives `updateTag("catalog")` once.
- **`guard-order` rows:** the buildings list and the building page.

- [ ] **Step 2: Run them to verify they fail, implement, run them to verify they pass**

- [ ] **Step 3: Build the two pages** (impeccable, Operate)

- [ ] **Step 4: Verify with `playwright-cli` at 1440 and 390 px** (preview, dev bypass). Expected:
- **Arabic name:** change Building B's Arabic name. `/ar` shows it in the building list and the aerial tooltip. Change it back.
- **Publish toggle:** untick Published on B. `/en` labels B "Coming soon", and its units leave `/en/residences`. Tick it again.
- **Undrawn floor:** add floor 9 to A. `/en/b/a` doesn't change, and `/en/b/a/floor/9` is 404. Draw floor 9: it shows on the tower and opens. Remove floor 9.
- **Guards:** removing floor 7 shows "This floor has units…". Publishing C shows "Add a tower render…".

- [ ] **Step 5: Commit:** `feat: edit buildings, publish guard, floors and floor outlines`

---

### Task 8: Unit types and rooms

**Files:**
- Create: `src/app/admin/buildings/[building]/types/[type]/page.tsx`, `src/components/admin/UnitTypeForm.tsx`, `src/components/admin/RoomList.tsx`, `src/components/admin/AddRoomForm.tsx`
- Modify: `src/lib/content.ts`, `src/server/content.ts`, `src/app/admin/content-actions.ts`, `src/app/admin/buildings/[building]/page.tsx`
- Test: `tests/lib/content.test.ts`, `tests/server/content.test.ts`, `tests/app/admin/content-actions.test.ts`, `tests/app/admin/guard-order.test.ts`

**Interfaces:**
- Consumes: `l10nField`, `intField`, `slugify`, `TEXT_MAX`, `useUpload`, `ImageSlot`, `HotspotEditor`, `parseDots` and `setImage`.
- Produces:
  - **In `src/lib/content.ts`:**
    - `parseUnitTypeDetails(form: FormData): { name: L10n; description: L10n; bedrooms: number; baths: number; areaSqm: number } | null`:
      - name up to 80 characters;
      - description up to 600;
      - `bedrooms` and `baths` 0–10;
      - `areaSqm` 10–2000, in whole m².
    - `roomSlug(name: L10n, taken: string[]): string | null`: `slugify(name.en)`, or null when that is empty or already taken.
  - **In `src/server/content.ts`:**
    - `updateUnitType(building, type, details, by)`.
    - `insertRoom(building, type, name: L10n, key: string, by): Promise<{ ok: true; slug: string } | { ok: false; error?: "room-exists" }>`:
      - It reads the `media` document by key; a missing one gives `{ ok: false }`.
      - The dot starts at the cutaway's centre, rounded.
      - It runs `updateOne({ building, slug: type, "rooms.slug": { $ne: slug } }, { $push: { rooms: { slug, name, image: { src: "/media/" + key, width, height }, dotX, dotY } }, $set: { updatedAt, updatedBy } })`. A `matchedCount` of 0 → `room-exists`.
    - `updateRoomName(building, type, room, name, by)`: `$set: { "rooms.$[r].name": name, … }` with `arrayFilters: [{ "r.slug": room }]`.
    - `deleteRoom(building, type, room, by)`: `$pull: { rooms: { slug: room } }`.
    - `updateRoomDots(building, type, dots, by)`, in one `withDb`: it reads the rooms, sets only `dotX` and `dotY` by slug, and writes `$set: { rooms, … }`.
  - **Actions** (owner or editor, `updateTag` on success):
    - `saveUnitType(building, type, prev, form)`;
    - `addRoom(building, type, form)`, with the fields `name_en`, `name_ar` and `key`, the key coming from `useUpload`;
    - `saveRoomName(building, type, room, prev, form)`;
    - `removeRoom(building, type, room, prev, form)`;
    - `saveRoomDots(building, type, shapes)`, using `parseDots` with the room slugs and the cutaway's size.
  - **Copy:**
    - invalid unit type: "Fill in English and Arabic (names up to 80 characters, descriptions up to 600). Bedrooms and baths are 0–10; area is 10–2,000 m²."
    - room-exists: "A room with this English name already exists."
    - no slug: "Use Latin letters or digits in the English name."
  - **`/admin/buildings/[building]/types/[type]`** 404s for an unknown type. It holds:
    - `UnitTypeForm`: the name, and the description as `rows=4` textareas with the Arabic one `dir="rtl"`, in English and Arabic; bedrooms, baths and area m².
    - The cutaway `ImageSlot` (`{ kind: "cutaway", building, type }`).
    - `RoomList`. Each room has its name in English and Arabic with Save, its still's `ImageSlot` (`{ kind: "room", … }`), and Remove with an inline confirm: "Remove {room}? Its still stays in storage."
    - `AddRoomForm`: the name in English and Arabic and a still file. It uploads first, then calls `addRoom`.
    - The dots `HotspotEditor`, in mode `dots` with the room names as labels.
  - **The building page** lists its unit types with links, showing the name, bedrooms and room count.

- [ ] **Step 1: Write the failing tests**
- **`parseUnitTypeDetails`:**
  - valid input parses, and a two-line description keeps its newline;
  - an area of 5 → `null`;
  - a missing Arabic description → `null`.
- **`roomSlug`:** `"Master Bedroom"` → `"master-bedroom"`; a taken slug → `null`; an Arabic-only English field → `null`.
- **`insertRoom`:**
  - on a 3840 × 2160 cutaway the dot is at `(1920, 1080)`;
  - the filter has `$ne`;
  - a missing media document → `{ ok: false }`;
  - a `matchedCount` of 0 → `room-exists`.
- **`updateRoomName`:** uses `arrayFilters`.
- **`deleteRoom`:** `$pull`s by slug.
- **`updateRoomDots`:** changes only `dotX` and `dotY`.
- **Each action:** the roles, a denial, invalid input, and the tag once on success.
- **`guard-order` row:** the unit type page.

- [ ] **Step 2: Run them to verify they fail, implement, run them to verify they pass**

- [ ] **Step 3: Build the page and its forms** (impeccable, Operate)

- [ ] **Step 4: Verify with `playwright-cli` at 1440 and 390 px** (preview, dev bypass). Expected:
- **Arabic description:** change A1's Arabic description. `/ar/b/a/residence/a1` shows it. Change it back.
- **Add a room:** add "Balcony" / "الشرفة" with `public/placeholders/room-a1-living.png` as its still.
  - It appears in the card's room list on `/en/b/a/residence/a1`, with a dot at the cutaway's centre.
  - `/en/b/a/residence/a1/balcony` loads.
- **Move and remove:** drag its dot, and the dot moves on the site. Remove the room: it's gone, and `/en/b/a/residence/a1/balcony` is 404.

- [ ] **Step 5: Commit:** `feat: edit unit types and rooms in English and Arabic, with room stills and dots`

---

### Task 9: Owner-only Users screen

**Files:**
- Create: `src/lib/staff.ts`, `src/server/staff.ts`, `src/app/admin/users/page.tsx`, `src/app/admin/users/actions.ts`, `src/components/admin/StaffRow.tsx`, `src/components/admin/AddStaffForm.tsx`
- Modify: `scripts/add-staff.ts`, `src/app/admin/nav.ts`
- Test: `tests/lib/staff.test.ts` (new), `tests/app/admin/users-actions.test.ts` (new), `tests/app/admin/guard-order.test.ts`

**Interfaces:**
- Produces:
  - **In `src/lib/staff.ts`** (relative imports only, with `import type { Role } from "../server/auth.ts"`):
    - `ROLES: Role[]`;
    - `parseStaffInput(email: unknown, role: unknown): { email: string; role: Role } | null`. It trims and lower-cases the email and uses today's regex from `scripts/add-staff.ts`. `scripts/add-staff.ts` now uses it.
  - **In `src/server/staff.ts`:**
    - `listStaff(): Promise<Staff[]>`, with projection `{ _id: 0, email: 1, role: 1 }`, sorted by email;
    - `upsertStaff(email, role, by)`: `updateOne({ email }, { $set: { email, role, updatedAt, updatedBy } }, { upsert: true })`;
    - `deleteStaff(email): Promise<boolean>`: `deleteOne({ email })`, true when `deletedCount === 1`.
  - **In `src/app/admin/users/actions.ts`:** `saveStaff(prev, form)` and `removeStaff(prev, form)`:
    - `requireStaff(["owner"])` first, then `parseStaffInput`.
    - The signed-in owner's own email gives `{ ok: false, error: "self" }`: "You can't change or remove your own access."
    - No `updateTag`, because users are not in the catalog.
    - A success returns `{ ok: true, email, role? }` for the checklist.
  - **`/admin/users`:**
    - `requireRole(["owner"])` first.
    - A table of staff: the email, a role select with Save, and Remove with an inline confirm: "Remove {email}? They lose admin access on their next request." The owner's own row is read-only and marked "you".
    - An "Add staff" form: email and role.
    - After an add or a remove, a `role="status"` checklist:
      - added: "Added {email} as {role}. Next: add this email to the Access policy (Zero Trust → Access → Applications → Compound admin → Policies). While the Google OAuth client is in Testing mode, also add them as a Google test user."
      - removed: "Removed {email}. Their admin access ended now. Next: remove the email from the Access policy and revoke their sessions (Zero Trust → Access → Users → Revoke)."
  - **`ADMIN_NAV`** gains `{ href: "/admin/users", label: "Users", roles: ["owner"] }`.

- [ ] **Step 1: Write the failing tests**
- **`parseStaffInput`:** `" Sam@X.co "` with `"sales"` → `{ email: "sam@x.co", role: "sales" }`; `"no-at"` → `null`; the role `"admin"` → `null`.
- **The actions:**
  - the role list is exactly `[["owner"]]`, and an editor or sales user makes no database call;
  - the owner's own email in either action → `self`, with no database call;
  - remove calls `deleteOne` with the lower-cased email;
  - removing an unknown email → `{ ok: false }`;
  - save upserts the role with `updatedBy`.
- **`guard-order` row:** the users page. Also mock `listStaff` from `@/server/staff` to push `"read"`, since this page reads staff, not the catalog.

- [ ] **Step 2: Run them to verify they fail, implement, run them to verify they pass**

- [ ] **Step 3: Build the page** (impeccable, Operate)

- [ ] **Step 4: Verify in preview.** Expected:
1. **Add:** as owner (dev bypass), add `sales-test@example.com` as sales. The add checklist shows.
2. **The sales view:** restart with `npm run preview -- --var ACCESS_DEV_EMAIL:sales-test@example.com`.
   - `/admin` is 200, and the nav shows Units only.
   - `/admin/compound`, `/admin/buildings` and `/admin/users` are 404.
3. **Remove:** back as owner, remove sales-test. Restart as sales-test: `/admin` is 404.

- [ ] **Step 5: Commit:** `feat: owner-only users screen to add, change and remove staff`

---

### Task 10: Security review, exit test, spec and ledger

**Files:**
- Modify: `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` (§6.2, §8, §11, §15)
- Create: `docs/superpowers/plans/2026-12-04-content-admin-ledger.md`

- [ ] **Step 1: Security review**

Run the `security-audit` skill in guidance mode on:
- `src/server/{auth,media,content,staff}.ts`;
- `src/app/admin/actions.ts`, `src/app/admin/media-actions.ts`, `src/app/admin/content-actions.ts` and `src/app/admin/users/actions.ts`;
- `src/app/media/[...key]/route.ts`;
- `scripts/add-staff.ts`.

Fix confirmed findings, writing a failing test first.

- [ ] **Step 2: Deploy:** `npm run deploy`.
Expected: an admin response carries `cf-placement: remote-FRA` (placement note in `docs/spikes/2026-12-03-placement.md`).

- [ ] **Step 3: [USER]** Sign in at `https://compound-site.morning-firefly-503d.workers.dev/admin` with Google in the in-app browser pane, as owner.

- [ ] **Step 4: Exit test on the deployed Worker**

In the signed-in tab:
1. **Aerial:** replace the aerial with `public/placeholders/aerial.png`. `/en` loads it from `/media/…?w=1920` as `image/webp` with the immutable `cache-control`, and from `?w=960` as `image/avif` in an AVIF browser.
2. **Floor outline:** on Building A, drag one corner of floor 7 and save. `/en/b/a` shows it on the first load after the save, and floor 7 still opens. Move it back.
3. **Dot and Arabic name:** on unit type A1, move the living-room dot and change the Arabic name. `/ar/b/a/residence/a1?unit=A7A` shows both on the first load. Change them back.
4. **Refused upload:** a text file renamed `.jpg` is refused with its message.

Record each save-to-visible time in the report.

- [ ] **Step 5: Negative checks with curl, no cookie**

Expected:
- `/admin/compound`, `/admin/users` and `/admin/buildings.rsc` give the Access redirect or 403, never 200 with admin data.
- `/media/dev/sample-compound/<aerial sha256>.png`:
  - with `?w=500` → 404;
  - with `?w=960` → 200 and an image content type.
- `/media/other/prefix/<same sha>.png?w=960` → 404.

- [ ] **Step 6: Security scan**

Run the `zap-scan` skill against the deployed workers.dev URL (the user owns it). Fix Critical and High findings that are in our code, with a failing test first where the finding is logic. List the rest in the report.

- [ ] **Step 7: Update the spec**
- **§6.2:** the 2026-12-04 decisions:
  - edit only, plus adding and removing floors and rooms;
  - upload in place;
  - both languages required;
  - the Users screen, with the Access steps still manual.
- **§8:**
  - serving through `/media/{key}?w=` with the custom loader;
  - the checksum-signed presigned PUT;
  - the 20 MB, 1,920 px and 12,000 px limits, which settle "verify at build";
  - an edge cache for `/media` waits for the custom domain (Plan 6), because the Cache API has no effect on workers.dev.
- **§11:**
  - `media` holds key, contentType, width, height, size, uploadedBy and createdAt;
  - edited documents carry `updatedAt` and `updatedBy`.
- **§15:** Plan 4's state.

- [ ] **Step 8: Write the Plan 4 ledger**

`docs/superpowers/plans/2026-12-04-content-admin-ledger.md` lists what the reviews deferred, plus these Plan 6 items:
- an edge cache for `/media` (Workers Caching or the Cache API) once the custom domain is live;
- the media quality setting, tuned against real renders;
- a 1,200 px width for the Open Graph image (spec §8);
- the import script for buildings, unit types and units from the signed unit list.

- [ ] **Step 9: Whole suite**

Run: `npm test && npx tsc --noEmit && npx eslint src tests scripts --quiet`
Expected: all pass, with no output from tsc or eslint.

- [ ] **Step 10: Commit:** `docs: plan 4 exit test, security scan, spec decisions and ledger`
