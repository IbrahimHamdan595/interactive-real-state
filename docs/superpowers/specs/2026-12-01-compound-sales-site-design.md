# Compound Sales Site: Design

Date: 2026-12-01
Status: draft, waiting for approval
Source spec: `/Users/admin/Downloads/Interactive Real Estate Website for Lebanon Build Plan and Requirements.docx` (Nov 29, 2026), called "the spec" below. This document keeps the spec's requirement IDs (V-xx visitor, L-xx leads, A-xx admin) and its non-functional targets. Where the two differ, this document wins: the stack, the compound level, and the multi-building model are new here.

Items marked **[call]** are decisions made during design, not by the client. Items marked **[confirm]** are assumptions to check with the developer at kickoff.

---

## 1. Intent

A real Lebanese developer is selling apartments in **one compound of several buildings**. The site walks a visitor from an aerial view of the compound to a building, a floor, an apartment and a room. Every step offers a WhatsApp chat or a booked visit. The Lebanese market is slow (transactions down about 25% year on year, per the spec), so each visit has to turn into a conversation.

The site is also a product. The code is a reusable viewer engine: the next developer needs new renders and new data, not new code.

**Success looks like:**
- A visitor on a mid-range phone over a 3 Mbps link reaches any apartment and sends an enquiry without a stall.
- The sales team gets every lead by email and WhatsApp within 1 minute.
- Staff keep availability current themselves, in under 30 seconds per change.

## 2. Goals, non-goals, anti-goals

**Goals (launch):** every P1 requirement in the spec (V-01 to V-12, L-01 to L-05, A-01 to A-04), adapted to the compound level below and to prices on request (V-09 drops the price filter, V-10 hides the price on every unit, A-01 edits status and description only). Also every non-functional target in the spec:
- LCP under 2.5 s at 3 Mbps.
- First load of 1.5 MB or less.
- 500 KB or less per transition.
- 60 fps on a 4-year-old mid-range Android phone.
- Under 200 ms from tap to visible feedback.
- English and Arabic, with Arabic right to left.
- Keyboard-reachable floors and units, and 4.5:1 text contrast.
- Server-rendered URLs with Open Graph images.
- 99.9% uptime.
- A rate limit and bot check on forms, and the admin behind two-factor login.
- The analytics events the spec lists.

**Non-goals (launch):**
- The spec's P2 items: brochure PDF, day and night toggle, 360 panoramas.
- Real-time 3D or free camera movement.
- Transition video clips. A CSS zoom toward the tapped region, then a cross-fade, replaces them (the spec's own MVP advice).
- Screens for managing tenants (developers). Each site is its own deployment of the same code, with its developer's own database (§10, §11) **[call]**.
- French. English and Arabic only.
- A Progress page with construction photos. The compound is finished, so buyers can visit real apartments.
- Prices and payment plans. Prices are on request.
- Mortgage calculator (the spec: buyers pay cash).
- A separate domain per building.
- Automatic tracing of floor outlines from ID masks (OpenCV). Staff draw them in the hotspot editor.
- CSV import of the sales team's sheet. It comes after launch if availability goes stale.

**Anti-goals (a failure even if it works):**
- A look copied from the reference site (The Solenne). Use its interaction pattern only.
- A price showing anywhere on the site.
- A page that stalls on a slow Lebanese connection.
- A lost lead, for any reason: an alert failure, a deploy, a bug in validation after insert.

## 3. Constraints

- Two developers, 8 weeks. Final renders for the first buildings arrive by the end of week 5.
- Design for a 3 Mbps link and a portrait phone first.
- **Platform: Cloudflare and MongoDB.** This is the user's decision and is not open.
- A real client means:
  - their domain;
  - their existing WhatsApp number, which visitors chat with through the `wa.me` button (lead alerts come from a separate number, §7.4);
  - a signed render brief;
  - the contract states "pre-rendered images, no free camera movement".

## 4. Approaches considered

| Option | What it is | Trade-off | Outcome |
|---|---|---|---|
| A. Spec as written | Next.js on Vercel, NestJS API, BullMQ and Redis worker on a VPS, Postgres with Prisma | Two deployables, a VPS and Redis. That is about a week of setup and upkeep out of 8, for a media volume of about 20 stills | Not chosen |
| B. One Next.js app on Vercel | Site, admin and API in one app, Neon Postgres, sharp for images | One deploy, no servers to run, tied to Vercel | Recommended at first; replaced by the user's platform choice |
| C. B on one VPS | Docker with Next.js, Postgres and a worker | Cheapest, but two people would own uptime, backups and patching | Not chosen |
| **Chosen: one Next.js app on Cloudflare, with MongoDB** | B's single-app shape, on Cloudflare Workers with MongoDB Atlas | One deploy, Cloudflare's edge close to Beirut, built-in bot check and image resizing. The cost is the Mongo connection behaviour on Workers (§10) and the OpenNext adapter layer | **Chosen by the user** |

## 5. Visitor experience

### 5.1 Levels and URLs

One domain serves one compound **[call]**, and each compound site is its own deployment (§10). A second compound for the same developer gets its own domain or subdomain and its own deployment. This keeps URLs short and stable, which matters because links get shared on WhatsApp and indexed by Google.

| Level | URL | Media layer | Hotspot layer | Interface layer |
|---|---|---|---|---|
| Compound | `/{locale}` | Aerial render of the compound | One polygon per building | Project name, nav (Residences, Amenities, Location, Book a Visit), building list as text |
| Building | `/{locale}/b/{building}` | Tower render of that building | One polygon per floor | Floor picker as a text list, the primary phone control (V-03) |
| Floor selected | `/{locale}/b/{building}/floor/{n}` | Same tower, floor highlighted | Same | Units on that floor: code, type, status |
| Residence | `/{locale}/b/{building}/residence/{unitType}?unit={code}` | Isometric cutaway of the unit type | One dot per room | Residence card (§5.3) |
| Room | `/{locale}/b/{building}/residence/{unitType}/{room}?unit={code}` | Full-screen interior still | None | Room name, room switcher, back |
| List | `/{locale}/residences` | None | None | All units with filters: building, bedrooms, floor range, status (V-09; no price filter, since prices are on request) |
| Other pages | `/{locale}/amenities`, `/{locale}/location`, `/{locale}/visit` | Renders and photos | None | Content |

- `{locale}` is `en` or `ar`. The root redirects to `/en` **[call]**, because the spec puts English first for the diaspora.
- Unit types belong to a building, because each building has its own layouts (the user's answer). One URL per unit type satisfies V-08; `?unit=` selects the specific apartment for the card.
- The browser back button walks back through the levels (V-07), because every level is its own URL.
- **Buildings not live yet [call].** Each building has a `published` flag.
  - An unpublished building still shows on the aerial, because it's in the render. It's labelled "Coming soon".
  - Tapping it opens a short panel with the building name, the WhatsApp button and Book a Visit, with the building filled in.
  - Its units stay out of `/residences` and the residence pages until staff publish it.
  - If the aerial render itself is late, the compound page shows the buildings as photo cards instead of the aerial.

### 5.2 The viewer engine (the part that needs care)

- **Three layers per level.** The media layer is `<img>`, the hotspot layer is inline SVG, and the interface layer is HTML.
- **Keeping hotspots aligned.** The SVG gets `viewBox="0 0 {imageWidth} {imageHeight}"`. The image uses `object-fit: cover` and the SVG uses `preserveAspectRatio="xMidYMid slice"` inside the same box. Polygons then scale and crop exactly like the image, and coordinates are never recalculated.
- **Transitions (timings from the frontend brief, §5.8; built with Motion).**
  - **Zoom:** on tap, the media layer scales toward the tapped polygon's bounding box for 900 ms with `cubic-bezier(0.65, 0, 0.35, 1)`, then cross-fades to the next still over 400 ms.
  - **Room switches:** fade through the ink colour, 250 ms out and 250 ms in.
  - **Tooltips and hovers:** 150 ms.
  - **Reduced motion:** with `prefers-reduced-motion`, every zoom becomes a 200 ms fade.
- **Preloading.** On hover or first tap of a building or floor, start loading the next level's still at the width the screen needs. The cross-fade waits for the image's `decode()` promise, with a spinner after 300 ms.
- **Portrait phones.** The aerial and the tower are landscape or square renders, so `cover` crops their sides on a portrait screen. The render brief (§9) asks for framing that keeps every building or floor inside the central portrait-safe area. The text lists (building list, floor picker) are the guaranteed path either way.
- **Pinch and pan** on the cutaway. Pinch and pan transform one wrapper around the image and the SVG together, so the dots stay aligned. Implementation is left to the builder (§13).
- **Keyboard and screen readers.** Each polygon is an SVG `<a>` or `role="button"` with a text label ("Floor 7, 3 available"). Focus follows the order of the text lists.

### 5.3 Residence card (V-05, V-10)

The card shows:
- building, floor, unit code
- status
- bedrooms and baths
- area in sqm
- "Price on request" in place of a price, on every unit
- description
- room list
- the WhatsApp and Book a Visit buttons

Prices are on request (the user's answer), so the WhatsApp button reads "Ask for the price on WhatsApp" **[call]**. On phones it sits above Book a Visit (spec, Lebanon section).

### 5.4 Floor tooltip (V-02)

The tooltip shows the floor number, the unit codes on that floor, and the number available. Tapping a floor on a phone selects it, with no hover needed.

### 5.5 Other pages

- **Amenities (V-12):** compound-level renders and a list.
- **Location (V-12):**
  - A static map image plus a list of landmarks with distances, in both languages.
  - An "Open in Google Maps" link.
  - An interactive map embed that loads only when the visitor taps it, to protect the first-load budget **[call]**.
- **Book a Visit:** the form (§7) on its own page, for the nav link.

### 5.6 Languages

- next-intl serves `/en` and `/ar`. `<html dir>` is `rtl` for Arabic.
- Layout uses only logical CSS properties (Tailwind `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), so RTL needs no separate styles.
- Every text field in the database is stored as `{ en, ar }`.
- Western or Arabic-Indic numerals in Arabic: follow the client's preference **[confirm]**. Default to Western digits.
- Area is always in sqm.

### 5.7 Visual design and copy

- **Design (the user's decision, 2026-12-01):**
  - The visual design follows the user's frontend brief (§5.8): an original dark, architectural look with fixed tokens and fonts.
  - `DESIGN.md` at the project root turns the brief into tokens, a component list and text wireframes. It needs the user's approval before UI building starts.
  - This replaces both the spec's two-week Figma phase and the earlier ready-made design system choice.
- **Translations (the user's decision):** Claude translates all text into Arabic. There is no separate native reviewer. The developer's team reads the Arabic when they approve the prototype screens in week 2–3.
- **Interface text lives in two files,** `messages/en.json` and `messages/ar.json`. Each is one flat list of key and text, with no nesting:

  ```json
  { "nav_residences": "Residences", "card_price_on_request": "Price on request" }
  ```

  - Keys use underscores, never dots, because next-intl reads a dot as nesting and rejects it in a key.
  - Components call `useTranslations()` with no namespace and `t('nav_residences')`.
  - Both files must have exactly the same keys. A unit test fails the build when one file has a key the other lacks.
- **Building and apartment text** (names, descriptions, amenities, landmarks) stays in the database as `{ en, ar }` fields. Claude translates it during content setup, and staff can edit both languages in the admin afterwards.

### 5.8 Frontend brief (binding for the visitor site)

The user's frontend brief, [`docs/frontend-brief.md`](../../frontend-brief.md), is binding for the visitor site. It covers tokens, type, screens, motion, languages, accessibility, performance and working rules. Every plan that touches the visitor site copies the brief's exact values into its Global Constraints.

**Reconciled with this design (the user's answers, 2026-12-01):**

| The brief says | This design does | Why |
|---|---|---|
| One building; the site opens on the Tower | A **Compound** screen comes first: the aerial render with one polygon per building. It uses the Tower's components and styling: header, gradients, accent fill at 25%, a tooltip with the building name and available count, and a bottom-sheet building picker on phones. Tapping a building opens its Tower. | The client has several buildings in one compound |
| Price in USD or "Price on request"; a price-range filter | Every unit shows "Price on request". There is no price filter and no price field in the data. | User's answer |
| Form: name, phone, date, unit (pre-filled) | Name, phone with country code, preferred date, visit type (on-site or video call). The unit shows as fixed text above the form. | Buyers abroad (§7.2); still 4 fields. User's answer |
| Mock data: project, floors, unit types, units | The mock file adds buildings (each with its tower render and floors) and the aerial. Unit types belong to a building (§11). Data access stays behind one module, `src/data/`, which Plan 3 switches to MongoDB. | Compound model |
| Residences list filters: bedrooms, floor range, price range, status | Building, bedrooms, floor range and status | Compound, and no prices |
| Dependencies: next, react, tailwindcss, motion, next-intl | Those are the UI packages. The server and tooling packages already approved in §10 stay. Any new UI package needs the user's OK first. | Brief rule 5 |

**Placeholders:** until renders arrive, grey 3840×2160 placeholder images with the state name printed on them, including the aerial.

**Working rules for every UI plan, from the brief:**
- `DESIGN.md` first, then wait for approval.
- Build order: tokens and layout shell → Compound → Tower → Residence → Room → Enquiry → Residences list → Arabic pass.
- After each screen, run it at 390 and 1440 px in both languages and fix what you find.
- Commit after each screen.

## 6. Admin panel

### 6.1 Access and roles (A-04, security)

- **Cloudflare Access** (Zero Trust) protects `/admin/*` and `/api/admin/*`. The app does not run its own login **[call]**, so it stores no passwords and no two-factor secrets.
- **The app still verifies on every admin request.** It checks the `Cf-Access-Jwt-Assertion` JWT against the Access team's public keys and the application audience, reads the email, and loads the role from the `users` collection. A missing or invalid JWT, or no user row, gives the API a 403 and admin pages a 404 with no admin content.
- **workers.dev is turned off at launch (Plan 6),** so the app is reachable only through the protected custom domain. Until then the Access app protects the workers.dev hostname's admin paths.
- **Staff sign in with Google (decided 2026-12-03).** Each staff account must have Google 2-step verification on. Google is the only login method on the Access app, and its policy allows listed emails only.
  - **Adding a staff member:**
    1. Add their email to the Access policy.
    2. Run `scripts/add-staff.ts` with the email and the role.
    3. While the Google OAuth client is in Testing mode, also add them as a Google test user.
  - **Removing a staff member:**
    1. Delete their `users` row. This cuts them off at once, because the app checks the row on every request. Plan 4's users screen adds a button for this step.
    2. Remove them from the Access policy.
    3. Revoke their Access sessions in Zero Trust.
  - Access team domain: `solitary-violet-1119.cloudflareaccess.com`. It is the JWT issuer, so renaming the team means changing `ACCESS_TEAM_DOMAIN`.
- **Admin language [call]:** `/admin` is English only, with its own layout, and uses the DESIGN.md tokens in a dense working style. Arabic content fields come with the content admin (Plan 4).
- **Roles [call]** (the spec names the roles but not their permissions):

| Role | Can do |
|---|---|
| owner | Everything, including managing users |
| sales | View, filter and export leads; edit unit status |
| editor | Content, media, hotspots, unit types, rooms; edit unit status |

### 6.2 Screens

- **Units table:**
  - inline edit of status
  - filter by building and floor
  - save on Enter

  The target is under 30 seconds per change.
- **Buildings and floors:** names, sort order, tower render, floor list.
- **Unit types and rooms:** specs, cutaway, rooms, interior stills.
- **Media:** upload in place (§8): each image slot has Upload or Replace, and there is no media library page. The system makes every size and format (A-02).
- **Hotspot editor (A-03):**
  - Draw building polygons on the aerial, floor polygons on each tower, and room dots on each cutaway.
  - Click to add points, drag to move, delete a point, close a polygon.
  - Paths are saved in the image's pixel coordinates.
  - It reuses the viewer's SVG layer, so what staff draw is exactly what visitors see.
- **Leads (A-04):** a table with filters (date, building, unit, channel) and CSV export. There is no delete.
- **Users** (owner only): email and role. The owner adds staff, changes roles and removes the `users` row. The Access policy and session revocation stay manual, and the screen lists those steps (§6.1).

**Decisions of 2026-12-04 (Plan 4):**
- Staff edit the buildings, unit types and units that exist, and add or remove floors and rooms inside them. New buildings, unit types and units come from the signed unit list through an import script at content setup (Plan 6).
- Old R2 objects are never deleted.
- English and Arabic are both required on every name and description.

### 6.3 Freshness (A-01)

Every admin save calls `updateTag` for the pages that show the changed data. The site shows the change on the next request, well inside the spec's 1 minute. This needs OpenNext's tag cache configured (§10).

## 7. Leads

### 7.1 WhatsApp button (L-01, L-02)

- The button is a `https://wa.me/{developerNumber}?text={message}` link. The message is pre-filled in the visitor's language and names the building, floor, unit and type, and asks for the price.
- It needs no API.
- A click sends an analytics event. It does not create a lead record.

### 7.2 Visit form (L-03)

The form has four visible fields:
1. **name**
2. **phone:** a country-code select, defaulting to +961 with common diaspora countries near the top, plus the number
3. **preferred date**
4. **visit type:** on-site or video call, for buyers abroad (spec, Lebanon section)

The unit is filled in from where the form was opened and shown as text, not as a field.

### 7.3 Server flow (L-04, L-05)

`POST /api/leads` runs these steps in order. A refused request stores nothing, and the visitor sees a message with the WhatsApp button.

1. **Same origin:** the `Origin` header must be the site's own; otherwise 403.
2. **Parse and validate** with hand-written checks (`src/lib/enquiry.ts`). Phone must be E.164 in shape (`^\+[1-9]\d{6,14}$`). The date must be today or later, within 6 months. Bodies over 10 KB get 413; bad input gets 400.
3. **Trap field:** the form carries a hidden `message` input that people never see or reach by keyboard. Any text in it gets 403.
4. **Config:** without `TURNSTILE_SECRET` or `IP_HASH_SALT` the route answers 503.
5. **Bot check:**
   - With a Turnstile token, verify it on the server: `success`, the site's `hostname` and the `lead` action. A bad or forged token gets 403.
   - **Without a token, accept the lead as unverified [call, 2026-12-09].** Turnstile fails with client errors 300010 and 600010 for visitors on Lebanese networks, on Wi-Fi and mobile data alike, even on Cloudflare's own troubleshooter page. A mandatory check would turn away the site's main audience, so the owner chose tighter limits for unverified requests instead. The widget hides itself when it fails, and Send stays enabled.
6. **Rate limit:**
   - Compute `ipHash = SHA-256(key + secret salt)`. The key is the IPv4 address, or the /64 prefix of an IPv6 address **[call, 2026-12-10]**. One IPv6 line owns a whole /64, so hashing single addresses would let it rotate past both limits now that no Turnstile solve is needed. The raw IP is never stored.
   - An unverified request first passes the Workers rate limiter `LEADS_LIMITER`: 2 per 60 seconds per ipHash. It stops a burst before the database count, which a burst could otherwise race.
   - Then count every lead with that hash in the last hour: a verified request is refused at 5, an unverified one at 2. Refusals get 429.
   - The hourly count lives in MongoDB because the Workers rate limiter only counts over 10- or 60-second windows.
7. **Insert the lead** with:
   - unit, building, project
   - locale
   - device class (mobile, tablet or desktop, from the user agent)
   - UTM fields (captured on landing and kept in `sessionStorage` until submit)
   - ipHash
   - `verified` (false without a token)
   - `createdAt`
   - alert state per channel

   From this point the lead is safe.
8. **Respond to the visitor** with success.
9. **Send the alerts** in `after()`:
   - Resend email to the project's alert emails. An unverified lead's email says so on its second line.
   - WhatsApp Cloud API template message to the project's alert numbers, while that channel is on.
   - Record `sentAt` or the error per channel.
10. **Retry failures:**
    - A Cron Trigger runs every minute. `worker.ts`'s `scheduled()` POSTs to `/api/cron/alerts` with `CRON_SECRET`.
    - It retries up to 25 leads per channel whose alert has no `sentAt` and whose last try is at least 50 seconds old.
    - Each try first claims the lead with one atomic update that raises `attempts` and sets `lastTryAt`, so overlapping runs never claim the same attempt.
    - Each email carries an idempotency key made from the lead id and a hash of the email body. A repeat with the same key returns Resend's first response. A 409 means a request with that key is still in progress (the key rules out a different body), and it counts as sent. WhatsApp has no such key yet, so a slow send to many numbers could repeat (Plan 5 ledger).
    - After 10 attempts the lead is marked `alertFailed`, which shows in the admin. A lead that arrives while no recipient is set uses its 10 attempts in about 10 minutes, and its alert is never sent. The lead itself is kept.

### 7.4 Records

- Leads are never deleted (spec). No code path deletes them.
- **Alert sender [call]:** lead alerts go out from one WhatsApp number on the Cloud API, registered under the user's own Meta business, not the developer's. It sends a utility template to the sales staff, who opt in once.
  - The developer's public number stays in the WhatsApp Business app, untouched. Moving a number onto the Cloud API normally takes it out of the app, and that app chat is the site's main conversion path.
  - One verified sender serves every future developer, so onboarding a developer needs no Meta paperwork from them.
  - Until the template is approved, email alerts work alone and the WhatsApp channel stays off by config.
- **Recipients:** the owner edits the alert emails and WhatsApp numbers in Admin → Compound → Lead alerts. They are stored in `projects.alerts` and never committed.
- **State at Plan 5 (2026-12-10):**
  - Email goes out from Resend's test sender (`ALERT_FROM`). It delivers only to the address of the Resend account owner. A verified sender domain comes with the custom domain in Plan 6.
  - WhatsApp is built but off: `WHATSAPP_ENABLED` is not `"1"`. While it's off, new leads store `alerts.whatsapp: null` and that channel is never retried.
- **Admin → Leads** lists leads newest first, with filters for dates, building, unit and visit type. An unverified lead shows "Unverified" beside its name. The CSV export is UTF-8 with a byte order mark, so Excel shows Arabic correctly, and its last column is `verified` (`yes` or `no`).

## 8. Media

- **Upload:**
  1. The admin asks the server for a presigned `PUT` URL to R2, signed with the S3 API through a small Workers-friendly signer such as `aws4fetch`.
  2. The browser uploads straight to R2, because renders are far larger than a request should carry through the app.
  3. The admin confirms, and the server records the media document with its width and height, read through the Images binding's `info()` call, which isn't billed.
- **Checksum:** the browser hashes the file (SHA-256) and the presigned `PUT` signs that checksum, so R2 refuses a body that doesn't match. The key is `{prefix}/{sha256}.{ext}`, so a confirmed key never changes.
- **Limits (settled 2026-12-04):** JPEG, PNG or WebP, up to 20 MB, at least 1,920 px wide, and no side over 12,000 px. A file the confirm step rejects is deleted from R2.
- **Keys:** `{developer}/{project}/{contentHash}.{ext}`, cached for one year as immutable.
- **Serving:** Cloudflare Images transformations on the R2 originals, with `format=auto` (AVIF or WebP by browser), at widths 960, 1920 and 3840 (spec). It runs in a public route, `/media/{key}?w=960|1920|3840`, which reads the original through the R2 binding and resizes it with the Images binding. A custom `next/image` loader points media sources at that route and sends every other image to OpenNext's `/_next/image`.
  - **Edge cache:** none yet. The Cache API has no effect on workers.dev, so an edge cache for `/media` waits for the custom domain (Plan 6).
  - About 50 originals at 3 widths is around 150 unique transformations a month, well inside the free 5,000.
  - Format doesn't count separately: AVIF and WebP at the same width count once.
  - **Above 1,200 px, images are WebP (decided 2026-12-03).** Cloudflare doesn't make AVIF above that size, so the 1920 and 3840 widths are served as WebP. This is accepted.
- **Studio masters:** high-quality JPEG files, not PNG or EXR, to keep uploads small and transforms fast. The 20 MB and 12,000 px limits above settle the input-limit check (decided 2026-12-04).
- **Open Graph images:** one per unit type, the cutaway at 1200 px wide, served through the same transformation (spec SEO target).

## 9. Render brief (compound version)

| Asset | Count | Spec | Used in |
|---|---|---|---|
| Aerial of the compound | 1 | 3840 px; every building fully visible and clearly separated; buildings inside the central portrait-safe area | Compound level |
| Tower hero | 1 per building | 3840 px; every floor visible; framing that survives a portrait crop | Building level |
| Building or floor ID mask | 1 per aerial or tower (optional) | Same camera, flat colour per building or floor | A tracing aid for staff; not used by code |
| Isometric cutaway | 1 per unit type | 3840 px; furnished; roof removed; plain dark background | Residence |
| Room centre coordinates | 1 list per cutaway | Pixel position of each room centre | Room dots (staff can also place them in the editor) |
| Interior still | 1 per room per unit type | 3840 px; eye-level camera | Room |

All pictures are 3D renders (the user's answer), and each building has its own layouts.

**Cost example at the spec's published prices:** 3 buildings, each with its own 3 unit types of 4 rooms:

| Item | Count | Price each | Subtotal |
|---|---|---|---|
| Aerial (priced as an exterior hero) | 1 | $499 | $499 |
| Tower hero | 3 | $499 | $1,497 |
| Cutaway | 9 | $299 | $2,691 |
| Interior still | 36 | $249 | $8,964 |
| **Total** | **49 stills** | | **$13,651** |

Each extra building with 3 unit types adds about $4,400. Get a Lebanese studio quote; these prices are a floor. Ask whether the developer's architect has a 3D model, which cuts modelling cost.

## 10. Architecture

```
Visitor phone ──► Cloudflare edge (custom domain, Turnstile, Access on /admin)
                        │
                        ▼
              Next.js app on Workers (@opennextjs/cloudflare)
              ├─ pages: server-rendered, cached (R2 incremental cache + tag cache)
              ├─ route handlers: /api/leads, /api/admin/*
              ├─ server actions: admin edits → updateTag
              └─ scheduled(): lead-alert retries every minute
                        │
        ┌───────────────┼──────────────────┬──────────────────┐
        ▼               ▼                  ▼                  ▼
  MongoDB Atlas    R2 (media +        Cloudflare Images    Resend / WhatsApp
  (driver over     page cache)        (resize + AVIF)      Cloud API
  TCP/TLS)
```

- **One deployment per site [call]:** each compound site is its own Worker deployment of the same code. A Wrangler environment holds its project slug, database name, Access audience and R2 prefix.
  - Onboarding a developer means a new environment plus data, with no code change.
  - One shared Worker for every developer was rejected for launch. It would need cache keys that know the domain (OpenNext caches by path, so `/en` on two domains would collide), per-developer secrets outside Wrangler, and a cross-developer admin role.
  - Revisit if a developer wants several compounds under one admin.
- **Runtime:**
  - Next.js App Router with TypeScript, on Cloudflare Workers through `@opennextjs/cloudflare`, on the Workers Paid plan.
  - OpenNext supports App Router, Route Handlers, ISR, `after()`, middleware, and image optimization through the Images binding.
- **Custom worker entry:** a small `worker.ts` wraps OpenNext's handler and adds the `scheduled` handler. Every minute it POSTs to `/api/cron/alerts` with `CRON_SECRET`, so the retries run inside the Next.js app (§7.3). OpenNext supports this pattern.
- **Workers rate limiters:** `AUTH_LIMITER` (120 per 60 seconds per IP, on admin requests that carry an Access token) and `LEADS_LIMITER` (2 per 60 seconds per ipHash, on unverified leads). Their counts are per Cloudflare location and approximate, so they stop bursts; the hourly lead limit stays in MongoDB.
- **A build needs Cloudflare's API:** `next.config.ts` calls `initOpenNextCloudflareForDev()`, which starts a remote proxy for the `remote` bindings (R2 media and Images) during `next build` as well. On 2026-12-09 the API's preview endpoint answered 500 from Beirut for about 12 hours, and no deploy could build until it recovered.
- **Caching:** OpenNext's R2 incremental cache, plus a tag cache so on-demand `updateTag` works. OpenNext offers D1 and Durable Object based tag caches; the builder picks one. **[verify at build]**
- **Database access:**
  - The official `mongodb` driver with `nodejs_compat`. TypeScript types describe each collection, and hand-written checks in `src/lib` validate input.
  - No Prisma: Prisma 7 does not support MongoDB.
  - **Never keep a module-level shared `MongoClient`.** Workers can't reuse I/O between requests, and the shared client pattern from Node tutorials errors. Create the client per request and close it in `after()`.
  - Each request then pays a new connection, about 300 ms per Cloudflare's docs. Visitor pages come from the page cache, so only admin actions, lead posts and cache misses pay it.
  - If measured latency hurts, move data access into a Durable Object that holds the connection. Cloudflare measures about 35 ms per query while it's warm.
  - **Measured 2026-12-04:** with `"placement": { "region": "aws:eu-central-1" }` a new connection costs about 100 ms, against about 700 ms from Beirut, and the public page is no slower. Placement stays and no Durable Object is needed (`docs/spikes/2026-12-03-placement.md`).
- **Server code layout:**
  - `src/server/{db,units,leads,media,auth,notify}.ts` hold all data access and rules.
  - Route handlers and server actions stay thin.
  - Each deployment connects only to its developer's database, named in its environment. One developer's data can't reach another's site.
- **Atlas:**
  - A region close to Lebanon, such as Frankfurt.
  - A tier with automated backups, because leads must never be lost.
  - Workers have no fixed outbound IPs, so the Atlas network allowlist must be open (`0.0.0.0/0`). Compensate with a dedicated database user with read and write rights on this database only, a long random password, and TLS.
- **Domain:**
  - The developer's domain DNS moves to Cloudflare (free). The Worker serves it as a custom domain, and workers.dev is off.
  - Cloudflare for SaaS can serve a domain without moving DNS, at more setup; use it only if the developer refuses to move DNS.
- **Accounts [call]:**
  - Cloudflare and Atlas go under the user's own account, since they run the engine for several developers.
  - The Meta business and the alert-sender number (§7.4) also go under the user's account.
  - The developer keeps their own WhatsApp Business app number for visitor chats.
- **Secrets** live in Wrangler secrets:
  - `MONGODB_URI`
  - `RESEND_API_KEY`
  - `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`
  - `TURNSTILE_SECRET`
  - `IP_HASH_SALT`
  - `CRON_SECRET`
  - R2 signing keys
  - Committed `vars` in `wrangler.jsonc`, not secrets: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `TURNSTILE_SITE_KEY`, `ALERT_FROM`, `SITE_URL`, `WHATSAPP_ENABLED`, `WHATSAPP_TEMPLATE` and `WHATSAPP_TEMPLATE_LANG`. Alert recipients are data, never vars (§7.4).
- **Libraries:**
  - Already chosen: `next`, `react`, `next-intl`, `tailwindcss`, `mongodb`, `@opennextjs/cloudflare`, `wrangler`, `aws4fetch`, `jose` (Access JWT), `posthog-js`.
  - Add anything else only with a reason.
  - `motion` for transitions, drag and the bottom sheets (the user's brief). Any other UI package needs the user's OK first (§5.8).

## 11. Data model (MongoDB)

Documents that staff edit also carry `updatedAt` and `updatedBy`. Neither field is sent to the browser.

**One database per developer on the shared Atlas cluster [call].** This replaces the spec's `tenant_id` column. Isolation comes from the database itself, so no query can forget a tenant filter. Translated text is `{ en, ar }`.

| Collection | Key fields | Notes |
|---|---|---|
| `projects` | slug, name, city, description, brand (colours, logo), aerial {image, width, height, buildingPaths: [{buildingId, d}]}, whatsappNumber, alerts {emails[], whatsappNumbers[]}, amenities[], location {lat, lng, mapImage, landmarks[]} | One per compound |
| `buildings` | projectId, slug, name, sortOrder, published, tower {image, width, height}, floors: [{number, label, d}] | Floors embedded: they are few and always read with the building. `tower` may be empty while unpublished |
| `unitTypes` | projectId, buildingId, slug, name, bedrooms, baths, areaSqm, description, cutaway {image, width, height}, rooms: [{slug, name, image, dotX, dotY, sortOrder}] | Rooms embedded. Unique on {buildingId, slug} |
| `units` | projectId, buildingId, floorNumber, unitTypeId, code, status (available, reserved, sold), orientation, updatedAt | Separate collection: changes daily and is filtered. Index on {projectId, status} and {buildingId, floorNumber}; unique on {projectId, code} |
| `leads` | project, building, unit (code), name, phone, preferredDate, visitType, locale, device, utm {source, medium, campaign, term, content}, ipHash, verified, alerts {email, whatsapp: {sentAt, attempts, lastTryAt, lastError} or null}, alertFailed, createdAt | Never deleted. Indexes on {ipHash, createdAt} and {project, createdAt}. `verified` is false for a lead sent without a Turnstile token; leads from before it existed have no field and count as verified. `alerts.whatsapp` is null when that channel was off at insert |
| `media` | key, contentType, width, height, size, uploadedBy, createdAt | One row per confirmed upload |
| `users` | email (unique), role | Matched against the Access JWT email |

## 12. Analytics

- **Tool:** PostHog, in cookieless mode **[call]**, so no consent banner is needed.
- **Events:**
  - `building_select`
  - `floor_select`
  - `unit_view`
  - `room_view`
  - `whatsapp_click`
  - `form_submit`

  Each carries building, floor, unit type and unit code where known. This gives the ranked "most viewed units" report the spec calls a selling point.

## 13. Left to the builder

- Pinch and pan for the cutaway: a small library or pointer events.
- The exact admin UI and component choices, within the chosen DESIGN.md (§5.7).
- Which OpenNext tag cache to use.
- Preload heuristics beyond §5.2.
- The WhatsApp message and template wording, in both languages.

## 14. Testing

- **Unit tests (Vitest):**
  - lead validation
  - rate limit
  - Access JWT verification and role checks
  - unpublished buildings kept out of lists and residence pages
  - `en.json` and `ar.json` have the same keys, and no key contains a dot
  - hotspot path read and write
  - alert retry selection
- **End to end (Playwright),** at 390 px with network throttling to 3 Mbps, in English and Arabic:
  - compound → building → floor → residence → room → form submit
  - back-button walk-back
  - keyboard-only pass
  - reduced-motion pass
- **Performance budget in CI:** first-load weight of 1.5 MB or less on the compound page, and LCP checked with Lighthouse at 3 Mbps.
- **Workers runtime check:** before each deploy, run `opennextjs-cloudflare preview` (the real Workers runtime, locally). The Mongo driver behaves differently there than in `next dev`.
- **Security:** run the security audit on the auth, forms, uploads and database code before launch. Before go-live, try to submit 6 leads in an hour and to reach `/admin` without Access.

## 15. Build plan (8 weeks, adjusted)

| Week | Work | Exit test |
|---|---|---|
| 1 | Discovery: unit list, buildings, layouts, brand. Send the render brief. Verify the user's own Meta business and alert number (once, for every future developer). Move DNS. Create accounts. **Spike: MongoDB from a deployed Worker, with latency measured** | Client signs the unit list and brief; a deployed Worker reads from Atlas |
| 2 | Prototype: compound → building → residence → room with grey placeholders and hard-coded data, deployed on Workers | A phone on a 3 Mbps throttle completes the flow with no stall |
| 2–3 | Write `DESIGN.md` from the frontend brief (tokens, components, wireframes) and get the user's approval (§5.7, §5.8) | Client approves the prototype screens in both languages; their team checks the Arabic |
| 3–5 | Back end and admin (developer 1): data, Access and roles, media upload, units table, hotspot editor | A status change in admin shows on the site at once |
| 3–6 | Viewer engine (developer 2): layers, transitions, preloading, routing, floor picker, filters, reduced motion | All P1 visitor requirements pass on 4 test devices |
| 6–7 | Leads, alerts, analytics, SEO, Location, final renders. Claude translates the remaining interface and content text into Arabic | A test lead reaches email (and WhatsApp, if Meta approved) within 1 minute |
| 8 | Hardening: budgets, devices, security checks, client training, go-live | Every non-functional target passes; the client completes the admin checklist alone |

Launch includes the buildings whose renders arrived by week 5. The rest go live later through the admin, with no code change.

**Plan series (renumbered 2026-12-03).** The weeks above are delivered as six implementation plans in `docs/superpowers/plans/`:

| # | Plan | Covers | State |
|---|---|---|---|
| 1 | Foundation | Project setup, deploy, MongoDB spike | Done |
| 2 | Viewer prototype | Compound → building → floor → residence → room, filters, visit form UI | Done |
| 3 | Live data and admin login | MongoDB catalog, page cache, Access and roles, units status table, connection speed | Done: the exit test passed on the deployed Worker on 2026-12-04, with the change visible on the first load after the save |
| 4 | Content admin | Media upload to R2, hotspot editor, buildings, unit types and rooms editing, users screen | Done: the exit test passed on the deployed Worker on 2026-12-09, with every change visible on the first load after the save. Carried items: `docs/superpowers/plans/2026-12-04-content-admin-ledger.md` |
| 5 | Leads and alerts | Real enquiry storage, Turnstile, rate limit, 10 KB body limit, email and WhatsApp alerts, retry cron | Done: the exit test passed on the deployed Worker on 2026-12-10. Test leads in English, and in Arabic for a unit, were stored. The later two alert emails went out within a second, and the first on the next retry after a recipient was set; a third request within the hour was refused. Turnstile does not finish on Lebanese networks, so leads from Lebanon arrive unverified (§7.3). WhatsApp is built but off until Meta approves the template. Carried items: `docs/superpowers/plans/2026-12-09-leads-alerts-ledger.md` |
| 6 | Content and launch | Amenities and Location content, SEO, analytics, real-render budget, custom domain, workers.dev off, full CSP | |

## 16. Risks

| Risk | Response |
|---|---|
| The MongoDB driver misbehaves on Workers | Spike in week 1. Fallback: the Durable Object connection pattern |
| Meta verification is slow | Start in week 1. Email alerts work without it; WhatsApp switches on by config |
| Renders arrive late or at the wrong angle. Separate layouts per building mean about 49 stills for 3 buildings | Brief in week 1 with a delivery schedule per building; a low-quality camera test before final renders; launch with the ready buildings, the rest as "Coming soon" |
| A landscape aerial crops badly on portrait phones | Portrait-safe framing in the brief; the text lists are the guaranteed path |
| The client asks for free camera movement | Show the week-2 prototype; the contract clause |
| Availability goes stale | Inline status edits in the units table; CSV import after launch if needed |
| An open Atlas allowlist | A least-privilege database user, a strong secret, TLS |
| Turnstile fails for visitors on Lebanese networks, so most leads arrive without a bot check | Accept them as unverified: a hidden trap field, 2 per hour per connection, a burst limit, and an "Unverified" label in alerts and the admin (§7.3). Watch for spam; report the failure to Cloudflare |

## 17. To confirm with the developer

**Answered by the user on 2026-12-01:**
- apartments only
- the compound is finished, so no Progress page
- prices on request
- English and Arabic only
- all 3D renders
- each building has its own layouts
- the visual design follows the user's frontend brief (`docs/frontend-brief.md`), reconciled in §5.8
- Claude translates into two flat files (`en.json`, `ar.json`), with no separate reviewer

**Still to confirm with the developer:**
- [ ] Number of buildings and their names.
- [ ] Number of unit types per building, and rooms per type.
- [ ] Arabic numeral style.
- [ ] Who receives lead alerts: emails and WhatsApp numbers.
- [ ] Whether they own a 3D model from their architect (lowers render cost).
- [ ] Whether they will move DNS to Cloudflare.
- [ ] Which staff need admin access, with which roles.

**Still to arrange by the user:**
- [ ] A spare phone number and Meta business verification for lead alerts (§7.4).
