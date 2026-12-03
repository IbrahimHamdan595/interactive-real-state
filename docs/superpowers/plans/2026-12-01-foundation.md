# Foundation Implementation Plan (Plan 1 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js app running on Cloudflare Workers in English and Arabic, with a proven, measured MongoDB Atlas connection from a deployed Worker.

**Architecture:** One Next.js App Router app built for Workers by `@opennextjs/cloudflare`. Locale is the first URL segment (`/en`, `/ar`), served by next-intl without middleware. Interface text comes from two flat JSON files. Database access goes through one helper that opens and closes a MongoDB client per call, because Workers cannot share I/O between requests.

**Tech Stack:** Next.js (App Router, TypeScript, Tailwind), `@opennextjs/cloudflare`, `wrangler`, `next-intl`, `mongodb`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md`. Read §5.6, §5.7, §10 and §14 before starting.

**Plan series:** each plan is written when the previous one is done.

| Plan | Covers |
|---|---|
| **1. Foundation (this plan)** | Scaffold, two languages, MongoDB spike (spec §15, week 1) |
| 2. Viewer prototype | Compound → building → floor → residence → room with placeholders and hard-coded data (week 2) |
| 3. Data and admin | Collections, Cloudflare Access and roles, units table, media upload, hotspot editor (weeks 3–5) |
| 4. Leads and alerts | Form, Turnstile, rate limit, email and WhatsApp alerts, retry cron (weeks 6–7) |
| 5. Content and launch | Amenities, location, SEO, analytics, budgets in CI, hardening (weeks 7–8) |

**[USER] steps:** steps marked [USER] need the user's own accounts (MongoDB Atlas, Cloudflare). The implementer stops, asks the user to do them, and continues when they confirm.

## Global Constraints

- TypeScript everywhere.
- Locales are exactly `en` and `ar`. `en` is the default, and `/` redirects to `/en`.
- `<html>` gets `lang={locale}` and `dir="rtl"` for `ar`, `dir="ltr"` for `en`.
- Interface text lives only in `messages/en.json` and `messages/ar.json`:
  - Each file is flat: one level of keys, and every value is a string.
  - Keys use underscores, never dots.
  - Both files have identical key sets.
  - Claude writes the Arabic.
- Layout CSS uses logical properties only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never `left` or `right`.
- Workers config sets `nodejs_compat`, with a compatibility date of `2025-03-20` or later (the MongoDB driver needs `node:net` and `node:tls`).
- **Never create a module-level shared `MongoClient`.** Use one client per call through `withDb`.
- Secrets are never committed: `.dev.vars` is git-ignored.
- No dependency beyond this plan's tech stack without a stated reason.

## Review Focus

1. **Atlas is unreachable or the allowlist blocks the Worker.** The health check answers 503 within about 6 s instead of hanging until the Worker times out. Pinned by the Task 3 test on the 5 s server-selection timeout.
2. **A secret is missing in the deployed Worker** (`wrangler secret put` was forgotten). The app fails with a clear message naming the variable, never a stack trace to the visitor. Pinned by Task 3 tests.
3. **A database error message leaks the cluster host or the user name.** The health response carries no error text. Pinned by Task 3's route test.
4. **Two requests run at once on the same Worker isolate.** Each gets its own client, so no "Cannot perform I/O on behalf of a different request" error. Pinned by Task 3's concurrency test.
5. **An unknown or mis-cased locale** (`/fr`, `/AR`) returns 404, not an English page or a crash. Pinned by Task 2's smoke check.

---

### Task 1: Scaffold the app and run it in the Workers runtime

**Files:**
- Create: the Next.js scaffold (`src/app/*`, `package.json`, `tsconfig.json`, `next.config.ts`, …)
- Create: `wrangler.jsonc`, `open-next.config.ts`
- Modify: `package.json` (scripts), `next.config.ts`, `.gitignore`

**Interfaces:**
- Produces: `npm run preview` (local Workers runtime on `http://localhost:8787`), `npm run deploy`, and `npm run cf-typegen`. The generated `cloudflare-env.d.ts` declares the global `CloudflareEnv`.

- [ ] **Step 1: Start the repository and commit the existing docs**

```bash
git init
git add docs
git commit -m "docs: add design and foundation plan"
```

- [ ] **Step 2: Create the Next.js app in the project root**

Run: `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes`
Expected: `src/app/page.tsx` exists, and `docs/` is untouched.

- [ ] **Step 3: Add the Cloudflare adapter and Wrangler**

Run: `npm i @opennextjs/cloudflare@latest && npm i -D wrangler@latest`

- [ ] **Step 4: Add the Workers config**

`wrangler.jsonc`:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "main": ".open-next/worker.js",
  "name": "compound-site",
  "compatibility_date": "2026-06-01",
  "compatibility_flags": ["nodejs_compat", "global_fetch_strictly_public"],
  "assets": { "directory": ".open-next/assets", "binding": "ASSETS" },
  "services": [{ "binding": "WORKER_SELF_REFERENCE", "service": "compound-site" }]
}
```

- `open-next.config.ts`: `export default defineCloudflareConfig();` imported from `@opennextjs/cloudflare`.
- `next.config.ts`: call `initOpenNextCloudflareForDev()` from `@opennextjs/cloudflare` at the top level, so `next dev` sees bindings.
- `package.json` scripts:

```json
{
  "build": "next build",
  "preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview",
  "deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy",
  "cf-typegen": "wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts",
  "test": "vitest run"
}
```

- `.gitignore`: append `.open-next`, `.wrangler` and `.dev.vars`.

- [ ] **Step 5: Run the starter page in the Workers runtime**

Run: `npm run preview`, then in another shell `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/`
Expected: `200`

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js on Cloudflare Workers with OpenNext"
```

---

### Task 2: Two languages from two flat files

**Files:**
- Create: `src/i18n/routing.ts`, `src/i18n/request.ts`
- Create: `messages/en.json`, `messages/ar.json`
- Create: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/[locale]/not-found.tsx`, `src/app/not-found.tsx`
- Modify: `src/app/layout.tsx`, which becomes a pass-through that returns `children`. `<html>` moves to the `[locale]` layout (next-intl's documented pattern).
- Delete: `src/app/page.tsx` (the `/` → `/en` redirect replaces it)
- Modify: `next.config.ts`
- Create: `vitest.config.ts`
- Test: `src/i18n/messages.test.ts`

**Interfaces:**
- Consumes: Task 1's scripts.
- Produces:
  - `routing` from `@/i18n/routing`: `defineRouting({ locales: ['en', 'ar'], defaultLocale: 'en' })`.
  - Every later page lives under `src/app/[locale]/` and must call `setRequestLocale(locale)`, because there is no middleware.
  - Components read text with `useTranslations()` (no namespace) and `t('key_name')`.

- [ ] **Step 1: Install and configure Vitest**

Run: `npm i next-intl && npm i -D vitest`

`vitest.config.ts`: resolve alias `@` → `./src`, and include `src/**/*.test.ts`.

- [ ] **Step 2: Write the failing test**

```ts
// src/i18n/messages.test.ts
import { describe, it, expect } from 'vitest';
import en from '../../messages/en.json';
import ar from '../../messages/ar.json';

describe('message files', () => {
  it('en and ar have the same keys', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
  it('are flat: every value is a non-empty string', () => {
    for (const file of [en, ar]) {
      for (const value of Object.values(file)) {
        expect(typeof value).toBe('string');
        expect((value as string).trim()).not.toBe('');
      }
    }
  });
  it('have no key containing a dot', () => {
    for (const key of Object.keys(en)) expect(key).not.toContain('.');
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run src/i18n/messages.test.ts`
Expected: FAIL, because `messages/en.json` cannot be resolved.

- [ ] **Step 4: Write the message files**

`messages/en.json`:

```json
{
  "nav_residences": "Residences",
  "nav_amenities": "Amenities",
  "nav_location": "Location",
  "nav_book_visit": "Book a Visit",
  "home_heading": "Explore the residences",
  "card_price_on_request": "Price on request",
  "whatsapp_ask_price": "Ask for the price on WhatsApp",
  "not_found_heading": "Page not found"
}
```

`messages/ar.json`:

```json
{
  "nav_residences": "الشقق",
  "nav_amenities": "المرافق",
  "nav_location": "الموقع",
  "nav_book_visit": "احجز زيارة",
  "home_heading": "اكتشف الشقق",
  "card_price_on_request": "السعر عند الطلب",
  "whatsapp_ask_price": "اسأل عن السعر عبر واتساب",
  "not_found_heading": "الصفحة غير موجودة"
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/i18n/messages.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 6: Wire next-intl without middleware**

- **`src/i18n/routing.ts`:** export `routing` as defined in Interfaces.
- **`src/i18n/request.ts`:** `getRequestConfig(async ({ requestLocale }) => …)`.
  - Await `requestLocale`.
  - Fall back to `routing.defaultLocale` when `hasLocale(routing.locales, requested)` is false.
  - Return `{ locale, messages: (await import(`../../messages/${locale}.json`)).default }`.
- **`src/app/[locale]/layout.tsx`:**
  - `generateStaticParams` returns both locales.
  - Call `notFound()` when `!hasLocale(routing.locales, locale)`, then call `setRequestLocale(locale)`.
  - Render `<html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>`, then `<NextIntlClientProvider>`, then a header nav with the four `nav_*` keys, then `children`.
- **`src/app/[locale]/page.tsx`:** call `setRequestLocale`, then render an `<h1>` with `t('home_heading')`.
- **`src/app/[locale]/not-found.tsx`:** render `t('not_found_heading')`, for missing pages inside a valid locale.
- **`src/app/not-found.tsx`:** render its own `<html lang="en"><body>` with plain "Page not found". It catches unknown locales such as `/fr`, where no locale layout exists.
- **`next.config.ts`:**
  - Wrap the config with `createNextIntlPlugin()` from `next-intl/plugin`.
  - Add `redirects()` returning `[{ source: '/', destination: '/en', permanent: false }]`.
  - Keep `initOpenNextCloudflareForDev()`.

No `middleware.ts` or `proxy.ts` (spec §10: Access protects the admin at the edge, and locale detection is not needed).

- [ ] **Step 7: Smoke-check both languages in the Workers runtime**

Run `npm run preview`, then:

```bash
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8787/
curl -s http://localhost:8787/en | grep -o '<html[^>]*>'
curl -s http://localhost:8787/ar | grep -o '<html[^>]*>'
curl -s http://localhost:8787/ar | grep -c 'احجز زيارة'
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/fr
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/AR
```

Expected, in order:
1. `307 http://localhost:8787/en`
2. A tag containing `lang="en"` and `dir="ltr"`
3. A tag containing `lang="ar"` and `dir="rtl"`
4. `1` or more
5. `404`
6. `404`

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: English and Arabic routes from two flat message files"
```

---

### Task 3: MongoDB helper and health check

**Files:**
- Create: `src/server/db.ts`
- Test: `src/server/db.test.ts`
- Create: `src/app/api/health/db/route.ts`
- Test: `src/app/api/health/db/route.test.ts`
- Create: `.dev.vars.example`
- Modify: `wrangler.jsonc` (add `"vars": { "MONGODB_DB": "compound-dev" }`)
- Regenerate: `cloudflare-env.d.ts` (`npm run cf-typegen`)

**Interfaces:**
- Consumes: `getCloudflareContext()` from `@opennextjs/cloudflare`, which gives `env.MONGODB_URI` (secret) and `env.MONGODB_DB` (var).
- Produces, in `@/server/db`:
  - `type DbClient = { db(name: string): Db; close(): Promise<void> }`
  - `type OpenClient = (uri: string) => Promise<DbClient>`
  - `connectClient: OpenClient`: connects with `{ maxPoolSize: 1, minPoolSize: 0, serverSelectionTimeoutMS: 5000 }`.
  - `withDb<T>(fn: (db: Db) => Promise<T>, open: OpenClient = connectClient): Promise<T>`: opens a client, runs `fn`, and always closes it. Plans 3 and 4 use only this.

- [ ] **Step 1: [USER] Create the Atlas database**

1. Create an Atlas project and cluster in Frankfurt (AWS `eu-central-1`). A free cluster is fine for the spike. Production moves to a tier with backups (spec §10).
2. Create a database user with `readWrite` on `compound-dev` only.
3. Set Network Access to `0.0.0.0/0`, because Workers have no fixed outbound IPs (spec §10).
4. Copy the connection string into `.dev.vars` as `MONGODB_URI=...`.

The implementer creates `.dev.vars.example` with `MONGODB_URI=mongodb+srv://USER:PASSWORD@HOST/` and never reads or prints the real file.

- [ ] **Step 2: Install the driver and write the failing tests**

Run: `npm i mongodb`

`src/server/db.test.ts`:
- `vi.mock('@opennextjs/cloudflare', …)` returns `getCloudflareContext: () => ({ env })`. Each test resets `env` to `{ MONGODB_URI: 'mongodb+srv://u:p@h/', MONGODB_DB: 'compound-dev' }`.
- A fake `open` returns `{ db: vi.fn((name) => ({ name })), close: vi.fn(async () => {}) }`.

```ts
it('returns fn result and closes the client', async () => {
  await expect(withDb(async () => 'x', open)).resolves.toBe('x');
  expect(client.close).toHaveBeenCalledTimes(1);
});
it('closes the client when fn throws, and rethrows', async () => {
  await expect(withDb(async () => { throw new Error('boom'); }, open)).rejects.toThrow('boom');
  expect(client.close).toHaveBeenCalledTimes(1);
});
it('uses the database named by MONGODB_DB', async () => {
  await withDb(async (db) => db, open);
  expect(client.db).toHaveBeenCalledWith('compound-dev');
});
it('opens a separate client for each concurrent call', async () => {
  await Promise.all([withDb(async () => 1, open), withDb(async () => 2, open)]);
  expect(open).toHaveBeenCalledTimes(2);
});
it('fails with a clear message when MONGODB_URI is missing', async () => {
  env.MONGODB_URI = undefined;
  await expect(withDb(async () => 1, open)).rejects.toThrow('MONGODB_URI is not set');
  expect(open).not.toHaveBeenCalled();
});
it('fails with a clear message when MONGODB_DB is missing', async () => {
  env.MONGODB_DB = undefined;
  await expect(withDb(async () => 1, open)).rejects.toThrow('MONGODB_DB is not set');
});
it('connects with pool size 1 and a 5 s server selection timeout', async () => {
  // vi.mock('mongodb') with MongoClient as a spy class whose connect() resolves to itself
  await connectClient('mongodb+srv://u:p@h/');
  expect(MongoClient).toHaveBeenCalledWith('mongodb+srv://u:p@h/',
    expect.objectContaining({ maxPoolSize: 1, minPoolSize: 0, serverSelectionTimeoutMS: 5000 }));
});
```

`src/app/api/health/db/route.test.ts` mocks `@/server/db`:

```ts
it('returns ok with a latency number', async () => {
  vi.mocked(withDb).mockResolvedValue({ ok: 1 });
  const res = await GET();
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.ok).toBe(true);
  expect(typeof body.ms).toBe('number');
});
it('returns 503 with no error details when the database fails', async () => {
  vi.mocked(withDb).mockRejectedValue(new Error('bad auth for user admin at cluster0.abc.mongodb.net'));
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ ok: false });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run src/server src/app/api`
Expected: FAIL, because `@/server/db` and `./route` don't exist.

- [ ] **Step 4: Implement `src/server/db.ts`**

- `withDb` reads `getCloudflareContext().env`.
- It throws `Error('MONGODB_URI is not set')` or `Error('MONGODB_DB is not set')` before opening anything.
- Then it opens the client, runs `fn(client.db(MONGODB_DB))` inside `try`, and closes in `finally`.
- `connectClient` is `new MongoClient(uri, options).connect()` with the options from Interfaces.
- Add a one-line comment saying why there is no shared client: Workers can't reuse I/O across requests.

- [ ] **Step 5: Implement `src/app/api/health/db/route.ts`**

- `export const dynamic = 'force-dynamic'`.
- `GET()` times `withDb((db) => db.command({ ping: 1 }))` with `Date.now()`.
- On success it returns `Response.json({ ok: true, ms })`.
- On error it calls `console.error('db health failed', err)` and returns `Response.json({ ok: false }, { status: 503 })`.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS (all tests in Tasks 2 and 3)

- [ ] **Step 7: Prove the driver works in the local Workers runtime**

Run `npm run cf-typegen && npm run preview`, then `curl -s http://localhost:8787/api/health/db`
Expected: `{"ok":true,"ms":<number>}`. If it returns `{"ok":false}`, read the `npm run preview` console for the driver error before changing anything.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: per-request MongoDB helper and health check"
```

---

### Task 4: Deploy and measure the MongoDB connection

**Files:**
- Create: `docs/spikes/2026-12-01-mongo-on-workers.md`

**Interfaces:**
- Consumes: `npm run deploy` (Task 1) and `GET /api/health/db` (Task 3).
- Produces: a measured decision that Plan 3 reads: either "per-request client is enough" or "add the Durable Object connection holder" (spec §10).

- [ ] **Step 1: [USER] Log in to Cloudflare**

The user creates or uses their Cloudflare account (on the Workers Paid plan, per spec §10) and runs `npx wrangler login` in their own terminal.

- [ ] **Step 2: [USER] Store the secret in Cloudflare**

The user runs `npx wrangler secret put MONGODB_URI` and pastes the connection string.

- [ ] **Step 3: Deploy**

Run: `npm run deploy`
Expected: the output ends with the `https://compound-site.<subdomain>.workers.dev` URL.

- [ ] **Step 4: Measure ten requests**

```bash
URL=https://compound-site.<subdomain>.workers.dev/api/health/db
for i in $(seq 1 10); do curl -s -w " total=%{time_total}\n" "$URL"; sleep 2; done
```

Expected: ten lines of `{"ok":true,"ms":N} total=T`.

- [ ] **Step 5: Record the result and the decision**

Write `docs/spikes/2026-12-01-mongo-on-workers.md` with:
- the date
- the Atlas region
- where the requests came from
- a table of the ten `ms` and `total` values
- the median of each

Then add the decision line:
- **Median `ms` ≤ 600:** "Per-request client is enough; Plan 3 uses `withDb` as is."
- **Median `ms` > 600:** "Plan 3 adds the Durable Object connection holder (spec §10)."

Note that workers.dev is still on. Plan 3 turns it off when the custom domain and Access arrive (spec §6.1).

- [ ] **Step 6: Commit**

```bash
git add docs/spikes
git commit -m "docs: record MongoDB-on-Workers latency and decision"
```
