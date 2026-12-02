# Viewer Prototype Implementation Plan (Plan 2 of 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The full visitor flow (Compound → Tower → Residence → Room → Enquiry, plus the Residences list) running in English and Arabic on placeholder renders and typed mock data, built to the user's frontend brief.

**Architecture:** Server-rendered App Router pages under `src/app/[locale]/` read everything through one data module (`src/data/index.ts`) backed by a typed mock file; Plan 3 swaps the mock for MongoDB without touching pages. Each level is a full-bleed Stage (next/image + scrims) with an inline SVG hotspot layer sharing its cover box. Motion scales the stage toward the tapped region, then a React `<ViewTransition>` cross-fades to the next route's still.

**Tech Stack:** Next.js 16.4 App Router, React 19.3 (`ViewTransition`), next-intl 4, Tailwind CSS 4, `motion` 14 (`motion/react`), next/image via the OpenNext Cloudflare Images binding, Vitest, `sharp` (already installed by Next) for placeholders, `playwright-cli` for screen checks.

**Spec:** `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md` (§5, §5.8 above all), the binding brief `docs/frontend-brief.md`, and `DESIGN.md` (a map; component details and wireframes are in `.impeccable/design-full.md`). Read all three before Task 1.

**Branch:** `plan-2-viewer` (already created; it holds the approved docs).

## Global Constraints

- The brief wins over this plan; DESIGN.md wins over any skill or component default (user CLAUDE.md).
- Colours, exactly: ink `#0E1420`, surface `#151C2B`, line `#2A3347`, text `#F4F1EA`, muted `#9AA3B2`, accent `#C8A46A`, available `#4CAF7A`, reserved `#D9A441`, sold `#8A8F99`. One accent: primary button, hovered/active building or floor (fill 25%, stroke), focus ring (2 px outline, 2 px offset). Text on the accent is ink.
- Type: Cormorant Garamond 500 (Latin display), Inter (Latin UI), IBM Plex Sans Arabic 400/500/600 (all Arabic, 600 at display sizes). Scale only 12, 14, 16, 20, 28, 40, 64 px. Labels 12 px uppercase 0.12em in English; no uppercase or tracking in Arabic.
- Spacing only 4, 8, 12, 16, 24, 32, 48, 72 px. Radius 2 px (`rounded-xs`), circles only for dots. Borders 1 px. No shadows, glows, blur, or gradients other than the image scrims.
- Interactive control edges use `muted`; `line` is decorative only.
- Phone composition below 1024 px, desktop from 1024 px. Touch targets ≥ 44 px; sheet rows 56 px.
- Logical CSS only (`ms/me/ps/pe/start/end/inset-inline`). One sanctioned exception: overlays positioned in **image pixel space** (room dots) use `left/top` percentages inside a `dir="ltr"` box, because render pixels never mirror. Chevrons and slide directions mirror in Arabic.
- Numbers, unit codes, sqm, dates and phone numbers render inside `<Ltr>` (`<bdi dir="ltr">`).
- Status is always a dot or bar **plus** its word. Every unit shows "Price on request"; there is no price anywhere and no price filter.
- Motion: zoom 900 ms `cubic-bezier(0.65, 0, 0.35, 1)` then cross-fade 400 ms; room change fades through ink 250 ms out, 250 ms in; hovers and tooltips 150 ms; `prefers-reduced-motion` turns every zoom and slide into a 200 ms fade and stops the dot pulse. Preload the next image on hover or pointer-down.
- Images: next/image, AVIF then WebP, `deviceSizes: [960, 1920, 3840]`, stage images `fill` + `sizes="100vw"`, the screen's main still gets `preload` (Next 16 replaced `priority`).
- SVG regions: `role="button"`, `tabIndex={0}`, an aria-label like "Floor 7, 2 units available", Enter and Space activate.
- Data only through `@/data` (`src/data/index.ts`). No page imports `mock.ts`.
- Interface text: flat keys with underscores in `messages/en.json` and `messages/ar.json`, identical key sets, Claude writes the Arabic; counts use ICU plurals with Arabic `zero/one/two/few/many/other`.
- New dependency allowed in this plan: `motion` only (named in the brief). Anything else: stop and ask the user (brief rule 5). Form validation is hand-written; no `zod`.
- Every page under `[locale]` calls `setRequestLocale(locale)`; no middleware.
- Tests live in `tests/` mirroring `src/`, Vitest in node environment, pure logic only.
- Per screen (brief rule 3–4): after the screen's code, run `npm run preview`, check it with `playwright-cli` at 390 and 1440 px in `/en` and `/ar`, fix what you find, then commit with a clear message. Stage named paths only, never `git add -A`.
- Before the first UI edit, load the `impeccable` skill and read its `reference/craft-floor.md`. After Task 9, run `/Users/admin/.claude/skills/impeccable/scripts/impeccable detect --json --changed` once.
- Never show a false success: the enquiry stub reports "sent" only when `ENQUIRY_DEMO=1` (local only); everywhere else it reports "unavailable" and offers WhatsApp.

## Review Focus

1. **An old shared link points at something that no longer exists** (`/en/b/zzz`, `/en/b/a/floor/99`, a type from another building, an unknown room). The visitor gets a 404, never a crash or the wrong apartment. Pinned by the accessor tests in Task 2 and the smoke checks in Tasks 4, 5 and 7.
2. **Arabic garbles numbers and codes or keeps English styling.** "7A", "118 m²" and phone numbers reverse, or Arabic labels are uppercased and tracked. Pinned by the `<Ltr>` grep and the Arabic screen checks in Tasks 3–10.
3. **Reduced-motion visitors still get the 900 ms zoom.** Pinned by the `transitionPlan` test in Task 6.
4. **On a slow link the zoom finishes before the next still has loaded**, leaving a blank frame. Pinned by preload-on-pointer-down (Task 6) and the throttled run in Task 10.
5. **The visit form accepts junk or double-submits** (empty name, letters in the phone, a past date, a double tap). Pinned by the `validateEnquiry` tests and the pending-state check in Task 8.

---

### Task 1: Design tokens, fonts and layout shell

**Files:**
- Modify: `src/app/globals.css`, `src/app/[locale]/layout.tsx`, `messages/en.json`, `messages/ar.json`
- Create: `src/i18n/navigation.ts`, `src/components/ui/Ltr.tsx`, `src/components/ui/button.ts`, `src/components/shell/LogoPlaceholder.tsx`, `src/components/shell/LanguageSwitch.tsx`, `src/components/shell/MenuSheet.tsx`, `src/components/shell/AppHeader.tsx`

**Interfaces:**
- Produces:
  - `Link`, `usePathname`, `useRouter`, `getPathname` from `@/i18n/navigation` (`createNavigation(routing)`).
  - `Ltr({ children }): JSX.Element` → `<bdi dir="ltr">`.
  - `buttonClass(variant: "primary" | "outline" | "outline-accent", extra?: string): string`.
  - Tailwind theme tokens: `bg-ink`, `bg-surface`, `border-line`, `text-text`, `text-muted`, `bg-accent`/`text-accent`/`border-accent`, `bg-status-available|reserved|sold`; font sizes `text-label` (12), `text-small` (14), `text-body` (16), `text-lead` (20), `text-display-md` (28), `text-display-lg` (40), `text-display-xl` (64); utilities `label` and `display` (switch to the Arabic font and drop tracking/uppercase under `:lang(ar)`).
  - `AppHeader` rendered once by the locale layout; its root carries `style={{ viewTransitionName: "site-header" }}`.

- [ ] **Step 1: Install Motion**

Run: `npm i motion`
Expected: `"motion"` appears in `package.json` dependencies.

- [ ] **Step 2: Tokens and fonts**

- `globals.css`: replace the scaffold theme with `@theme` variables for every colour, font size and the three font families (`--font-display`, `--font-ui`, `--font-arabic`). `html { background: var(--color-ink) }`, `body` uses `--font-ui` and `text-text`; `:lang(ar) body` uses `--font-arabic` with line-height 1.7. Define `@utility label` (12 px, 500, uppercase, 0.12em) and `@utility display` (Cormorant 500); under `:lang(ar)` both switch to `--font-arabic`, `display` uses weight 600, `label` drops uppercase and tracking. Global `:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px }`. Delete the scaffold's Geist variables and dark-mode block.
- `[locale]/layout.tsx`: load `Cormorant_Garamond` (weight 500, `latin`), `Inter` (`latin`), `IBM_Plex_Sans_Arabic` (weights 400/500/600, `arabic`) from `next/font/google` with `display: "swap"` and the three `variable` names above; put all three variables on `<html>`.

- [ ] **Step 3: Shell components**

- `LogoPlaceholder`: 28 px square, 1 px `text` border, project initials in Cormorant 14 px, then the project name as `label`. For now the name comes from a prop (Task 2 feeds it from data).
- `LanguageSwitch`: two `Link`s to the same pathname with `locale="en"` (text "EN") and `locale="ar"` (text "العربية"); the current one has `aria-current="true"`.
- `MenuSheet` (phones, `lg:hidden`): a 44 px button opening a native `<dialog>` (focus trap and Esc for free) with the three nav links and Book a Visit.
- `AppHeader`: absolute at the top, 56 px / 72 px (`lg`), logo at start; from `lg` the three `label` links, `LanguageSwitch`, and `Book a Visit` (`buttonClass("outline-accent")`, links to `/visit`); below `lg` logo, `LanguageSwitch`, `MenuSheet`.
- Add message keys (en and ar): `nav_menu`, `nav_close`, `lang_label`. Keep the existing `nav_*` keys.

- [ ] **Step 4: Run the message parity test**

Run: `npm test`
Expected: PASS (the Plan 1 parity test now covers the new keys).

- [ ] **Step 5: Screen check**

Run `npm run preview`; with `playwright-cli` open `http://localhost:8787/en` and `/ar`, `resize 390 844` then `resize 1440 900`, screenshot each.
Expected: ink background; header with logo and switch on both widths; links and outlined Book a Visit only at 1440; menu button opens the dialog at 390; Arabic header mirrored with the switch at the end edge, no uppercase; Tab shows the accent focus ring.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/app/globals.css "src/app/[locale]/layout.tsx" src/i18n/navigation.ts src/components messages
git commit -m "feat: design tokens, fonts and layout shell"
```

---

### Task 2: Typed mock data, data module and placeholders

**Files:**
- Create: `src/data/types.ts`, `src/data/mock.ts`, `src/data/index.ts`, `src/lib/geometry.ts`, `scripts/make-placeholders.ts`, `public/placeholders/*.png` (generated)
- Modify: `next.config.ts` (images), `wrangler.jsonc` (images binding), `tsconfig.json` (`"allowImportingTsExtensions": true`)
- Test: `tests/lib/geometry.test.ts`, `tests/data/mock.test.ts`, `tests/data/index.test.ts`

**Interfaces:**
- Produces in `@/data/types`:
  ```ts
  export type L10n = { en: string; ar: string };
  export type Status = "available" | "reserved" | "sold";
  export type Render = { src: string; width: number; height: number };
  export type Project = { slug: string; name: L10n; city: L10n; description: L10n; whatsappNumber: string; aerial: Render; buildingPaths: { building: string; d: string }[] };
  export type Floor = { number: number; d: string };
  export type Building = { slug: string; name: L10n; published: boolean; sortOrder: number; tower: Render | null; floors: Floor[] };
  export type Room = { slug: string; name: L10n; image: Render; dotX: number; dotY: number };
  export type UnitType = { slug: string; building: string; name: L10n; bedrooms: number; baths: number; areaSqm: number; description: L10n; cutaway: Render; rooms: Room[] };
  export type Unit = { code: string; building: string; floor: number; type: string; status: Status };
  export type UnitRow = Unit & { buildingName: L10n; typeName: L10n; bedrooms: number; baths: number; areaSqm: number };
  export type UnitFilter = { building?: string; bedrooms?: number; floorMin?: number; floorMax?: number; status?: Status };
  export type FloorSummary = { floor: Floor; units: (Unit & { typeName: L10n })[]; available: number };
  ```
- Produces in `@/data` (all `async`; unpublished buildings expose only `getBuilding` and `listBuildings`):
  `getProject(): Promise<Project>`, `listBuildings(): Promise<Building[]>` (by `sortOrder`), `getBuilding(slug): Promise<Building | undefined>`, `listFloorSummaries(building): Promise<FloorSummary[]>` (top floor first; `[]` when unpublished), `getUnitType(building, type): Promise<UnitType | undefined>`, `getUnit(code): Promise<Unit | undefined>`, `unitForResidence(building, type, code): Promise<Unit | undefined>` (only when the unit belongs to both), `listUnits(filter: UnitFilter): Promise<UnitRow[]>` (published buildings, sorted by building, floor desc, code), `availableCount(building): Promise<number>`.
- Produces in `@/lib/geometry`: `type BBox = { x: number; y: number; width: number; height: number }`, `pathBBox(d: string): BBox` (absolute `M L H V Z` only; throws `Error("Unsupported path command: <c>")` otherwise).

- [ ] **Step 1: Write the failing geometry tests**

```ts
it("measures an absolute rectangle path", () => {
  expect(pathBBox("M 10 20 H 30 V 40 H 10 Z")).toEqual({ x: 10, y: 20, width: 20, height: 20 });
});
it("measures a polygon with L commands", () => {
  expect(pathBBox("M 0 0 L 100 50 L 40 120 Z")).toEqual({ x: 0, y: 0, width: 100, height: 120 });
});
it("rejects relative commands", () => {
  expect(() => pathBBox("m 0 0 h 10")).toThrow("Unsupported path command: m");
});
```

- [ ] **Step 2: Run to verify they fail, implement `pathBBox`, run to verify they pass**

Run: `npx vitest run tests/lib/geometry.test.ts` → FAIL (module missing), then PASS (3 tests).

- [ ] **Step 3: Write the mock and its integrity tests**

`mock.ts` exports `project`, `buildings`, `unitTypes`, `units`. Values:
- Project: name `{ en: "Sample Compound", ar: "مجمّع تجريبي" }`, city Beirut / بيروت, `whatsappNumber: "0000000000"` with comment `// shortcut: placeholder until the developer's number arrives; Plan 3 reads it from the project record`, aerial `/placeholders/aerial.png` 3840×2160.
- Building paths on the aerial: `a` `M 760 560 H 1480 V 1720 H 760 Z`, `b` `M 1600 760 H 2240 V 1720 H 1600 Z`, `c` `M 2360 960 H 3000 V 1720 H 2360 Z`.
- Buildings: `a` "Building A / المبنى A", published, 8 floors; `b` "Building B / المبنى B", published, 6 floors; `c` "Building C / المبنى C", unpublished, `tower: null`, `floors: []`. Towers `/placeholders/tower-a.png`, `/placeholders/tower-b.png`, 3840×2160. Floor `n` path: `M 1520 ${1880 - 140 * n} H 2320 V ${2020 - 140 * n} H 1520 Z`.
- Unit types: `a1` (A, 2 bed, 2 bath, 118 m²), `a2` (A, 3 bed, 3 bath, 165 m²), `b1` (B, 1 bed, 1 bath, 82 m²), `b2` (B, 3 bed, 2 bath, 148 m²); cutaways `/placeholders/cutaway-<type>.png` 3840×2160; rooms `living`, `kitchen`, `bedroom`, `bath` (b1 has `living`, `bedroom`, `bath`), each with `/placeholders/room-<type>-<room>.png` 3840×2160 and a dot inside the cutaway. Two-line descriptions in both languages, no invented facts beyond the layout.
- Units: two per floor, codes `<BUILDING><floor><A|B>` (e.g. `A7A`), `A` side uses the building's first type, `B` side the second. Status: floor divisible by 3 → A side `sold`; floor ≡ 1 (mod 4) → B side `reserved`; otherwise `available`.

`tests/data/mock.test.ts` asserts:
- every unit's building exists, its floor exists in that building, and its type belongs to that building;
- unit codes are unique;
- every `L10n` anywhere in the mock has non-empty `en` and `ar` (walk the objects);
- every building path's `pathBBox` lies inside the aerial, every floor path inside its tower, every dot inside its cutaway;
- every `Render.src` exists under `public/`;
- building `c` has no units.

- [ ] **Step 4: Write the failing accessor tests**

```ts
it("returns undefined for an unknown building", async () => expect(await getBuilding("zzz")).toBeUndefined());
it("hides another building's type", async () => expect(await getUnitType("a", "b1")).toBeUndefined());
it("hides types of an unpublished building", async () => expect(await getUnitType("c", "a1")).toBeUndefined());
it("lists floors top first with counts", async () => {
  const floors = await listFloorSummaries("a");
  expect(floors.map((f) => f.floor.number)).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
  for (const f of floors) expect(f.available).toBe(f.units.filter((u) => u.status === "available").length);
});
it("filters by status", async () => {
  const rows = await listUnits({ status: "sold" });
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => r.status === "sold")).toBe(true);
});
it("filters by building, bedrooms and an inclusive floor range", async () => {
  const rows = await listUnits({ building: "b", bedrooms: 3, floorMin: 2, floorMax: 4 });
  expect(rows.every((r) => r.building === "b" && r.bedrooms === 3 && r.floor >= 2 && r.floor <= 4)).toBe(true);
  expect(rows.map((r) => r.floor)).toEqual([4, 3, 2]);
});
it("never lists unpublished buildings", async () => expect((await listUnits({})).some((r) => r.building === "c")).toBe(false));
it("matches a unit only to its own residence", async () => {
  expect(await unitForResidence("a", "a1", "A7A")).toMatchObject({ code: "A7A" });
  expect(await unitForResidence("a", "a2", "A7A")).toBeUndefined();
});
```

- [ ] **Step 5: Run to verify they fail, implement `src/data/index.ts`, run to verify they pass**

Run: `npx vitest run tests/data` → FAIL (exports missing), then PASS. The integrity test on `Render.src` still fails until Step 6.

- [ ] **Step 6: Generate placeholders**

`scripts/make-placeholders.ts` imports `../src/data/mock.ts` and, for every `Render` (aerial, towers, cutaways, rooms), writes a 3840×2160 PNG with `sharp(Buffer.from(svg)).png({ compressionLevel: 9 })`: fill `#4A4F57`, the state name centred in 160 px white sans (`AERIAL · Sample Compound`, `TOWER · Building A`, `CUTAWAY · A1`, `ROOM · A1 · Living`), and the hotspot geometry drawn as 6 px `#6B7280` outlines (building paths on the aerial, floors on towers, 24 px circles at room dots) so alignment is visible. Comment: `// shortcut: uses the sharp copy Next installs, not a declared dependency; fine for a one-off generator, declare it if the script becomes part of the build.`

Run: `node scripts/make-placeholders.ts && ls public/placeholders | wc -l`
Expected: `23` files; `npm test` fully PASS.

- [ ] **Step 7: Image pipeline**

- `next.config.ts`: `images: { formats: ["image/avif", "image/webp"], deviceSizes: [960, 1920, 3840] }`.
- `wrangler.jsonc`: add `"images": { "binding": "IMAGES" }`.

Run `npm run preview`, then `curl -s -o /dev/null -w "%{http_code} %{content_type}\n" -H "Accept: image/avif,image/webp" "http://localhost:8787/_next/image?url=%2Fplaceholders%2Faerial.png&w=1920&q=75"`
Expected: `200 image/avif`. If local preview cannot run the Images binding, record a ruling and repeat the check against the deployed Worker in Task 10.

- [ ] **Step 8: Commit**

```bash
git add src/data src/lib/geometry.ts scripts public/placeholders next.config.ts wrangler.jsonc tsconfig.json tests/lib tests/data
git commit -m "feat: typed mock data module and placeholder renders"
```

---

### Task 3: Stage, hotspots, picker sheet and the Compound screen

**Files:**
- Create: `src/components/stage/Stage.tsx`, `src/components/stage/HotspotLayer.tsx`, `src/components/stage/RegionTooltip.tsx`, `src/components/stage/PickerSheet.tsx`, `src/components/ui/StatusLabel.tsx`, `src/components/ui/ActionPair.tsx`, `src/components/compound/ComingSoonPanel.tsx`, `src/lib/sheet.ts`, `src/lib/whatsapp.ts`
- Modify: `src/app/[locale]/page.tsx` (becomes the Compound screen), `src/components/shell/LogoPlaceholder.tsx` (name from `getProject()`), messages
- Test: `tests/lib/sheet.test.ts`, `tests/lib/whatsapp.test.ts`

**Interfaces:**
- Consumes: `@/data` accessors, `pathBBox`, `Ltr`, `buttonClass`, `Link`.
- Produces:
  - `Stage({ render: Render; alt: string; preload?: boolean; children?: ReactNode })`: fixed full-viewport box; next/image `fill`, `sizes="100vw"`, `object-cover`; top scrim (ink 88% → 0 over 160 px) and bottom scrim (over 240 px); `children` render inside the same box. Exposes the image wrapper element through `StageContext` (`{ stageRef: RefObject<HTMLDivElement | null> }`) for Task 6.
  - `type Region = { id: string; d: string; ariaLabel: string; tooltip: ReactNode; comingSoon?: boolean }`.
  - `HotspotLayer({ render: Render; regions: Region[]; activeId?: string; onActivate: (id: string, box: BBox) => void; onIntent?: (id: string) => void })`: SVG `viewBox="0 0 W H"`, `preserveAspectRatio="xMidYMid slice"`; hover/focus fills accent at 25% with a 1 px accent stroke over 150 ms; active keeps the fill with a 2 px stroke; `comingSoon` regions get a dashed `muted` stroke; Enter/Space/click call `onActivate`; pointer-enter/pointer-down call `onIntent`.
  - `RegionTooltip`: surface, 1 px line, flips away from the nearest edge, 150 ms fade.
  - `type PickerRow = { id: string; primary: ReactNode; secondary: ReactNode; href?: string; onSelect?: () => void }`; `PickerSheet({ title: string; rows: PickerRow[] })`: `lg:hidden`, Motion `drag="y"`, peek 120 px, open at 70% of the viewport, snaps through `nearestSnap`.
  - `nearestSnap(offset: number, velocity: number, snaps: number[]): number` returns the snap closest to `offset + velocity * 0.2`.
  - `whatsappHref(number: string, text: string): string` returns `https://wa.me/<digits>?text=<encoded>`.
  - `StatusLabel({ status: Status })`: 8 px dot in the status colour plus the word.
  - `ActionPair({ whatsappText: string; whatsappNumber: string; enquiry: { unitCode?: string; summary: string } })`: Book a Visit (primary) and WhatsApp (outline), equal width; WhatsApp first on phones. Book a Visit opens the EnquiryPanel in Task 8; until then it links to `/visit`.

- [ ] **Step 1: Write the failing tests**

```ts
it("stays closed when released near the bottom", () => expect(nearestSnap(10, 0, [0, -300, -600])).toBe(0));
it("snaps to the closest point", () => expect(nearestSnap(-280, 0, [0, -300, -600])).toBe(-300));
it("follows a fast flick upward", () => expect(nearestSnap(-100, -800, [0, -300, -600])).toBe(-300));
it("follows a fast flick downward", () => expect(nearestSnap(-500, 900, [0, -300, -600])).toBe(-300));

it("builds a wa.me link with digits only", () =>
  expect(whatsappHref("+961 70 000 000", "Hi A7A")).toBe("https://wa.me/96170000000?text=Hi%20A7A"));
it("encodes Arabic text", () =>
  expect(whatsappHref("0000000000", "مرحبًا")).toBe(`https://wa.me/0000000000?text=${encodeURIComponent("مرحبًا")}`));
```

- [ ] **Step 2: Run to verify they fail, implement `src/lib/sheet.ts` and `src/lib/whatsapp.ts`, run to verify they pass**

Run: `npx vitest run tests/lib` → FAIL, then PASS.

- [ ] **Step 3: Build the components and the Compound screen**

The Compound page reads `getProject`, `listBuildings`, `availableCount`.
- **Stage:** aerial with `preload`.
- **Regions:** one per building path. Published buildings navigate to `/b/<slug>` (plain `router.push` here; Task 6 adds the zoom). An unpublished building opens `ComingSoonPanel`.
- **Tooltip:** building name (`display`, 28), floor count, and available count with a StatusLabel.
- **Desktop:** the project name in `display` 64 at the bottom start, the city · building count, and a `label` row "BUILDINGS A B C" of links (the keyboard path).
- **Phone:** a `PickerSheet` titled `compound_choose_building`, one row per building.

`ComingSoonPanel` is a native `<dialog>` with the name, "Coming soon", and an `ActionPair` whose WhatsApp text is `whatsapp_message_building`.

Message keys: `compound_choose_building`, `compound_buildings`, `building_floors` (plural), `units_available` (plural), `coming_soon`, `aria_building` ("{name}, {count} units available"), `whatsapp_message_building`, `whatsapp_us`, plus the `status_available`, `status_reserved` and `status_sold` words.

- [ ] **Step 4: Smoke checks**

Run `npm run preview`, then:

```bash
curl -s http://localhost:8787/en | grep -c 'role="button"'
curl -s http://localhost:8787/ar | grep -c 'مجمّع تجريبي'
curl -s http://localhost:8787/en | grep -c 'Coming soon'
```

Expected: `3`, then `1` or more, then `1` or more.

- [ ] **Step 5: Screen check (390 and 1440, en and ar)**

Expected:
- the aerial fills the viewport and the outlines in the placeholder sit exactly under the hover fills at both widths;
- the tooltip doesn't cover its building;
- the picker sheet drags between peek and open at 390;
- Tab reaches all three buildings with the accent ring;
- building C shows the dashed outline and opens the panel;
- the Arabic layout is mirrored, but the aerial and its regions are not.

- [ ] **Step 6: Commit**

`git add` the files above, then commit: `feat: compound screen with building hotspots and picker`.

---

### Task 4: Tower screen with floor regions

**Files:**
- Create: `src/app/[locale]/b/[building]/page.tsx`, `src/app/[locale]/b/[building]/floor/[floor]/page.tsx`, `src/components/tower/TowerView.tsx`, `src/components/tower/FloorIndex.tsx`, `src/components/tower/FloorPanel.tsx`, `src/components/ui/BackLink.tsx`
- Modify: messages

**Interfaces:**
- Consumes: `Stage`, `HotspotLayer`, `RegionTooltip`, `PickerSheet`, `StatusLabel`, `ComingSoonPanel`, `listFloorSummaries`, `getBuilding`.
- Produces:
  - `TowerView({ building: Building; floors: FloorSummary[]; selected?: number })`, shared by both routes.
  - `BackLink({ href: string; label: string })`: `label` style with a chevron that mirrors in Arabic.
  - Floor routes are `/b/<building>/floor/<n>`. A unit row links to `/b/<building>/residence/<type>?unit=<code>`.

- [ ] **Step 1: Build the routes**

- `generateStaticParams` covers both locales × published buildings (× floors on the floor route). Set `dynamicParams = false` on the floor route.
- An unknown building calls `notFound()`. An unpublished building renders a full-screen `ComingSoonPanel` page. A floor not in the building calls `notFound()`.
- **TowerView:**
  - `BackLink` "‹ Compound" and the building name in `display` (40 / 28 on phones).
  - One region per floor, with the aria-label `aria_floor` ("Floor {n}, {count} units available") and a tooltip with the floor number in `display` 28, the unit codes in `<Ltr>`, and the available count.
  - Activating a floor goes to its floor route.
- **Desktop:** `FloorIndex` is a vertical list of floor-number links along the end edge, with the selected one marked.
- **Phones:** a `PickerSheet` titled `tower_floors`, one row per floor (number, codes, available count).
- **Selected floor:** `FloorPanel` lists that floor's units (code, layout name, StatusLabel, chevron). It opens as the sheet's open state on phones and as a panel beside the tooltip on desktop.
- Message keys: `back_to_compound`, `tower_floors`, `floor_label`, `aria_floor`.

- [ ] **Step 2: Smoke checks**

```bash
curl -s http://localhost:8787/en/b/a | grep -c 'role="button"'
curl -s http://localhost:8787/en/b/a/floor/7 | grep -c 'A7A'
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/en/b/a/floor/99
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/en/b/zzz
curl -s http://localhost:8787/en/b/c | grep -c 'Coming soon'
curl -s http://localhost:8787/ar/b/a/floor/7 | grep -c '<bdi dir="ltr">A7A</bdi>'
```

Expected: `8`, `1` or more, `404`, `404`, `1` or more, `1` or more.

- [ ] **Step 3: Screen check (390 and 1440, en and ar)**

Expected:
- the floor outlines align with the fills;
- the FloorIndex sits at the end edge (the left in Arabic);
- the sheet rows are 56 px tall and the floor panel lists units with their status words;
- the codes stay left to right in Arabic.

- [ ] **Step 4: Commit:** `feat: tower screen with floor regions, index and picker`

---

### Task 5: Residence screen

**Files:**
- Create: `src/app/[locale]/b/[building]/residence/[type]/page.tsx`, `src/components/residence/ResidenceView.tsx`, `src/components/residence/ResidenceCard.tsx`, `src/components/residence/RoomDots.tsx` (with `RoomList` and a shared highlight context), `src/components/residence/DraggableSheet.tsx`, `src/components/residence/PinchPanStage.tsx`, `src/lib/pinch.ts`
- Modify: messages
- Test: `tests/lib/pinch.test.ts`

**Interfaces:**
- Consumes: `getUnitType`, `unitForResidence`, `getBuilding`, `getProject`, `nearestSnap`, `ActionPair`, `StatusLabel`, `BackLink`, `Ltr`.
- Produces:
  - `pinchScale(startDistance: number, distance: number, startScale: number, min?: number, max?: number): number` (defaults `min = 1`, `max = 3`).
  - Room hrefs `/b/<building>/residence/<type>/<room>?unit=<code>`. The `unit` param is kept only when `unitForResidence` matches.
  - `ResidenceCard({ building, type, unit?, project })` in the brief's order: floor, code and status (only when there's a unit), layout name, StatTrio (bedrooms, baths, area in m²), "Price on request", description `line-clamp-2`, the `rooms_heading` list, then `ActionPair`.

- [ ] **Step 1: Write the failing pinch tests**

```ts
it("doubles when fingers spread twice as far", () => expect(pinchScale(100, 200, 1)).toBe(2));
it("caps at the maximum", () => expect(pinchScale(100, 1000, 1)).toBe(3));
it("never shrinks below the minimum", () => expect(pinchScale(200, 100, 1)).toBe(1));
it("builds on the scale at gesture start", () => expect(pinchScale(100, 150, 2)).toBe(3));
```

- [ ] **Step 2: Run to verify they fail, implement, run to verify they pass**

Run: `npx vitest run tests/lib/pinch.test.ts`, which must fail first and then pass.

- [ ] **Step 3: Build the screen**

- **Not found:** an unknown building, an unpublished building, or an unknown or other-building type calls `notFound()`.
- **Desktop:** the cutaway takes the start 60% with `object-contain` inside an aspect-ratio box (`dir="ltr"`). Room dots sit at `left: dotX / width × 100%` and `top: dotY / height × 100%` (the sanctioned exception). `ResidenceCard` fills the end 40%.
- **Phone:** the cutaway takes about 55vh inside `PinchPanStage`. Two pointers scale through `pinchScale`, one pointer pans with Motion drag inside bounds, and a double tap resets; the dots move with the image. The card sits in a `DraggableSheet` with peek, half and full snaps (peek shows floor, status, layout name and `ActionPair`).
- **Dots:** 12 px circles in `text` with a 1 px ink ring and a 2.4 s pulse (scale 1 → 1.6 and fade, stopped under reduced motion). Each is a `Link` to its room, labelled with the room name. Hovering or focusing a dot highlights its `RoomList` row, and the reverse.
- **WhatsApp text:** `whatsapp_message_unit` names the building, floor, unit and layout and asks for the price (spec §7.1). Without a unit it uses `whatsapp_message_type`.
- **Message keys:** `stat_beds`, `stat_baths`, `stat_area`, `unit_sqm`, `rooms_heading`, `back_to_building`, `whatsapp_message_unit`, `whatsapp_message_type`, `floor_unit` ("Floor {floor} · {unit}").

- [ ] **Step 4: Smoke checks**

```bash
curl -s "http://localhost:8787/en/b/a/residence/a1?unit=A7A" | grep -c 'Price on request'
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/en/b/a/residence/b1
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/en/b/c/residence/a1
curl -s "http://localhost:8787/ar/b/a/residence/a1?unit=A7A" | grep -c 'السعر عند الطلب'
```

Expected: `1` or more, `404`, `404`, `1` or more.

- [ ] **Step 5: Screen check (390 and 1440, en and ar)**

Expected:
- the dots sit on the placeholder circles at both widths, after pinching too;
- the dot and row highlight in both directions;
- the sheet snaps without overshoot and keeps `ActionPair` visible at peek;
- the card order matches the brief;
- "118 m²" stays left to right in Arabic.

- [ ] **Step 6: Commit:** `feat: residence screen with cutaway, room dots and detail card`

---

### Task 6: Zoom transitions and cross-fades

**Files:**
- Create: `src/lib/zoom.ts`, `src/components/stage/useZoomNavigate.ts`
- Modify: `src/components/stage/Stage.tsx` (wrap the image in `ViewTransition`), `HotspotLayer.tsx`, `PickerSheet.tsx`, `FloorPanel.tsx`, `src/app/[locale]/page.tsx`, `TowerView.tsx`, `src/app/globals.css`
- Test: `tests/lib/zoom.test.ts`

**Interfaces:**
- Consumes: `StageContext`, `BBox`, `Render`, `useRouter` from `@/i18n/navigation`, `animate` and `useReducedMotion` from `motion/react`, `getImageProps` from `next/image`, `preload` from `react-dom`, `ViewTransition` and `startTransition` from `react`.
- Produces:
  - `zoomTransform(region: BBox, image: { width: number; height: number }, box: { width: number; height: number }): { scale: number; x: number; y: number }`:
    - map the region through object-fit cover (`s = max(box.w / image.w, box.h / image.h)`, centred crop);
    - `scale = min(box.w / (region.w × s), box.h / (region.h × s)) × 0.9`, capped at 4;
    - `x` and `y` move the region's centre to the box centre (transform origin at the centre).
  - `transitionPlan(reducedMotion: boolean): { zoomMs: number; fadeMs: number; ease: [number, number, number, number] }`.
  - `useZoomNavigate(): { intent(href: string, next: Render): void; go(href: string, region: BBox | null): Promise<void> }`:
    - `intent` prefetches the route and preloads the next still's srcset;
    - `go` zooms (unless reduced motion), then pushes the route inside `startTransition`.

- [ ] **Step 1: Write the failing tests**

```ts
it("centres an already-centred region without moving", () => {
  const t = zoomTransform({ x: 1728, y: 972, width: 384, height: 216 }, { width: 3840, height: 2160 }, { width: 400, height: 800 });
  expect(t.scale).toBeCloseTo(2.53125, 4);
  expect(t.x).toBeCloseTo(0, 4);
  expect(t.y).toBeCloseTo(0, 4);
});
it("moves an off-centre region to the middle and caps the scale", () => {
  const t = zoomTransform({ x: 960, y: 540, width: 384, height: 216 }, { width: 3840, height: 2160 }, { width: 1920, height: 1080 });
  expect(t).toEqual({ scale: 4, x: 1536, y: 864 });
});
it("plans the brief's zoom and cross-fade", () =>
  expect(transitionPlan(false)).toEqual({ zoomMs: 900, fadeMs: 400, ease: [0.65, 0, 0.35, 1] }));
it("plans a 200 ms fade with no zoom under reduced motion", () =>
  expect(transitionPlan(true)).toEqual({ zoomMs: 0, fadeMs: 200, ease: [0.65, 0, 0.35, 1] }));
```

- [ ] **Step 2: Run to verify they fail, implement `src/lib/zoom.ts`, run to verify they pass**

- [ ] **Step 3: Wire the transitions**

- **Stage:** wrap the image in `<ViewTransition name="stage" share="stage-crossfade" default="none">`.
- **globals.css:**
  - `::view-transition-old(.stage-crossfade)` and `::view-transition-new(.stage-crossfade)` get a 400 ms animation duration.
  - The header's `site-header` group gets `animation: none`.
  - Under `prefers-reduced-motion: reduce`, those durations become 200 ms.
- **Callers:** Compound regions, Tower regions, the picker sheet rows and the `FloorPanel` unit rows call `intent` on pointer-enter and pointer-down and `go` on activation. Picker rows pass `region: null` and fade only.
- **Before writing:** read `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md` first for the `share`/`default` semantics.

- [ ] **Step 4: Run the full suite:** `npm test` passes.

- [ ] **Step 5: Screen check at 1440 and 390**

Click through `/en` → building A → floor 7 → unit A7A in `playwright-cli`. Expected:
- the URL sequence is `/en/b/a`, then `/en/b/a/floor/7`, then the residence URL;
- the stage visibly scales toward the clicked region before each change;
- the browser back button returns level by level (V-07);
- `playwright-cli console` shows no errors.

- [ ] **Step 6: Commit:** `feat: zoom transitions and cross-fades between levels`

---

### Task 7: Room screen

**Files:**
- Create: `src/app/[locale]/b/[building]/residence/[type]/[room]/page.tsx`, `src/components/room/RoomBar.tsx`, `src/lib/rooms.ts`
- Modify: `src/app/globals.css` (room fade), messages
- Test: `tests/lib/rooms.test.ts`

**Interfaces:**
- Consumes: `Stage`, `ActionPair`, `BackLink`, `getUnitType`, `unitForResidence`.
- Produces:
  - `adjacentRooms<T extends { slug: string }>(rooms: T[], slug: string): { prev: T; next: T; index: number; total: number }`. It wraps around and throws when the slug is unknown.
  - `stepForKey(key: string, dir: "ltr" | "rtl"): -1 | 0 | 1`.

- [ ] **Step 1: Write the failing tests**

```ts
const rooms = [{ slug: "living" }, { slug: "kitchen" }, { slug: "bedroom" }, { slug: "bath" }];
it("finds neighbours in the middle", () =>
  expect(adjacentRooms(rooms, "kitchen")).toEqual({ prev: rooms[0], next: rooms[2], index: 1, total: 4 }));
it("wraps at the ends", () => {
  expect(adjacentRooms(rooms, "living").prev).toBe(rooms[3]);
  expect(adjacentRooms(rooms, "bath").next).toBe(rooms[0]);
});
it("rejects an unknown room", () => expect(() => adjacentRooms(rooms, "garage")).toThrow());
it("maps arrows to reading direction", () => {
  expect(stepForKey("ArrowRight", "ltr")).toBe(1);
  expect(stepForKey("ArrowRight", "rtl")).toBe(-1);
  expect(stepForKey("ArrowLeft", "rtl")).toBe(1);
  expect(stepForKey("Enter", "ltr")).toBe(0);
});
```

- [ ] **Step 2: Run to verify they fail, implement, run to verify they pass**

- [ ] **Step 3: Build the screen**

- **Not found:** an unknown room, or any invalid parent, calls `notFound()`.
- **Stage:** the room still with `share="room-fade"`. CSS: the old image fades out over 250 ms, the new one fades in over 250 ms after a 250 ms delay, so the change passes through ink (the html background). Under reduced motion it is a 200 ms fade.
- **RoomBar:**
  - Content: room name (`display` 28), the `room_counter` "{current} / {total}" in `<Ltr>`, previous and next links (44 px, chevrons mirrored in Arabic), and the `ActionPair`.
  - Layout: two rows on phones; one row on desktop, with the actions at the end edge.
  - Keys: arrow keys step through `stepForKey` using the document direction.
- **Back link:** at the top start, "‹ Residence A7A" (`back_to_residence`).
- **Message keys:** `room_counter`, `room_prev`, `room_next`, `back_to_residence`.

- [ ] **Step 4: Smoke checks**

```bash
curl -s "http://localhost:8787/en/b/a/residence/a1/kitchen?unit=A7A" | grep -c '2 / 4'
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:8787/en/b/a/residence/a1/garage"
```

Expected: `1` or more, then `404`.

- [ ] **Step 5: Screen check (390 and 1440, en and ar):** the action buttons stay visible in the bar; previous and next go through ink; the arrow keys follow the reading direction.

- [ ] **Step 6: Commit:** `feat: room screen with fade-through-ink switcher`

---

### Task 8: Enquiry panel and form

**Files:**
- Create: `src/lib/enquiry.ts`, `src/data/enquiry.ts` (`"use server"`), `src/components/enquiry/EnquiryForm.tsx`, `src/components/enquiry/EnquiryPanel.tsx`, `src/app/[locale]/visit/page.tsx`
- Modify: `src/components/ui/ActionPair.tsx` (Book a Visit opens the panel), `.dev.vars.example` (add `ENQUIRY_DEMO=1`), messages
- Test: `tests/lib/enquiry.test.ts`, `tests/data/enquiry.test.ts`

**Interfaces:**
- Produces:
  - `COUNTRY_CODES = ["+961", "+971", "+966", "+974", "+965", "+33", "+1", "+44", "+61", "+49"] as const`.
  - `type EnquiryInput = { name: string; countryCode: string; phone: string; date: string; visitType: string; unit?: string }`.
  - `type EnquiryField = "name" | "phone" | "date" | "visitType"`.
  - `validateEnquiry(input: EnquiryInput, today: Date): { ok: true; value: {…normalised, e164: string} } | { ok: false; errors: EnquiryField[] }`. The rules:
    - **name:** trimmed, 1–100 characters.
    - **phone:** `countryCode` must be in the list; the phone has spaces and dashes removed and must be 6–14 digits; the combined `e164` must match `^\+[1-9]\d{6,14}$`.
    - **date:** ISO `YYYY-MM-DD`, from `today` to `today` plus 6 months (inclusive), compared as UTC calendar dates.
    - **visitType:** `onsite` or `video`.
    - **unit:** optional, at most 20 characters, `^[A-Z0-9-]+$`.
  - `submitEnquiry(prev: EnquiryResult, form: FormData): Promise<EnquiryResult>`, with `type EnquiryResult = { status: "idle" } | { status: "invalid"; errors: EnquiryField[] } | { status: "sent"; unit?: string; date: string } | { status: "unavailable" }`. It validates on the server, then returns `sent` only when `getCloudflareContext().env.ENQUIRY_DEMO === "1"`, and `unavailable` otherwise. It stores nothing; Plan 4 replaces the body.
  - `EnquiryPanel({ open, onClose, unitCode?, summary, whatsappHref })`: on desktop a 440 px side panel from the end edge over an ink 60% dim; on phones a full-screen sheet with WhatsApp above the form. It is a native `<dialog>`.

- [ ] **Step 1: Write the failing tests**

```ts
const today = new Date("2026-12-10T12:00:00Z");
const ok = { name: "Rana", countryCode: "+961", phone: "70 123 456", date: "2026-12-12", visitType: "onsite" };
it("accepts a valid enquiry and normalises the phone", () =>
  expect(validateEnquiry(ok, today)).toMatchObject({ ok: true, value: { e164: "+96170123456" } }));
it("rejects an empty name", () => expect(validateEnquiry({ ...ok, name: "  " }, today)).toEqual({ ok: false, errors: ["name"] }));
it("rejects letters in the phone", () => expect(validateEnquiry({ ...ok, phone: "70abc" }, today)).toEqual({ ok: false, errors: ["phone"] }));
it("rejects an unknown country code", () => expect(validateEnquiry({ ...ok, countryCode: "+999" }, today)).toEqual({ ok: false, errors: ["phone"] }));
it("rejects a past date", () => expect(validateEnquiry({ ...ok, date: "2026-12-09" }, today)).toEqual({ ok: false, errors: ["date"] }));
it("rejects a date beyond six months", () => expect(validateEnquiry({ ...ok, date: "2027-06-11" }, today)).toEqual({ ok: false, errors: ["date"] }));
it("accepts the last day of the window", () => expect(validateEnquiry({ ...ok, date: "2027-06-10" }, today).ok).toBe(true));
it("rejects an unknown visit type", () => expect(validateEnquiry({ ...ok, visitType: "drone" }, today)).toEqual({ ok: false, errors: ["visitType"] }));
it("reports every bad field at once", () =>
  expect(validateEnquiry({ ...ok, name: "", phone: "1", date: "x" }, today)).toEqual({ ok: false, errors: ["name", "phone", "date"] }));
```

`tests/data/enquiry.test.ts` mocks `@opennextjs/cloudflare` as in Plan 1 and builds `FormData`:
- A valid form with `ENQUIRY_DEMO` set to `"1"` returns `{ status: "sent", unit: "A7A", date }`.
- The same form without it returns `{ status: "unavailable" }`.
- An invalid form returns `{ status: "invalid", errors: ["name"] }` whatever the flag says.

- [ ] **Step 2: Run to verify they fail, implement both modules, run to verify they pass**

- [ ] **Step 3: Build the form and panel**

- **EnquiryForm:** uses `useActionState(submitEnquiry)`.
  - Fields in order:
    1. unit summary, as fixed text in `<Ltr>` where it holds codes;
    2. name;
    3. phone (country select, default +961, plus a digits input with `inputMode="tel"`, kept left to right);
    4. preferred date (`type="date"` with `min`/`max` from the window);
    5. visit type, as two radio buttons styled as a segmented control.
  - Inline errors appear on blur (via `validateEnquiry` on the client) and on submit (from the server): `small` text plus a 2 px reserved-colour bar at the start edge. The submit button is disabled while pending.
  - Success replaces the form with `enquiry_success` ("Request sent for {unit}"), the date and WhatsApp. `unavailable` shows `enquiry_unavailable` with a prominent WhatsApp button.
- **Wiring:** `ActionPair`'s Book a Visit opens `EnquiryPanel`. `/[locale]/visit` renders the same form as a full page, with no unit.
- **Local demo flag:** run `printf 'ENQUIRY_DEMO=1\n' >> .dev.vars` (append only; never read or print `.dev.vars`).
- **Message keys:** `enquiry_title`, `field_name`, `field_phone`, `field_country_code`, `field_date`, `field_visit_type`, `visit_onsite`, `visit_video`, `enquiry_submit`, `enquiry_or`, `err_name`, `err_phone`, `err_date`, `err_visit_type`, `enquiry_success`, `enquiry_unavailable`, `enquiry_unit_summary`.

- [ ] **Step 4: Screen check (390 and 1440, en and ar)**

In `playwright-cli`, on the A7A residence:
1. Open Book a Visit and submit empty. Expected: three inline errors.
2. Fill valid values and submit. Expected: the success state naming A7A, because the local flag is set.

Also expected:
- the panel is a side panel at 1440 and a full sheet at 390, with WhatsApp above the form;
- the digits and the date stay left to right in Arabic;
- Esc closes the panel.

- [ ] **Step 5: Security review**

Run the `security-audit` skill in guidance mode on `src/lib/enquiry.ts`, `src/data/enquiry.ts` and `EnquiryForm.tsx`, focused on the user-input boundary. Fix any confirmed finding with a failing test first.

- [ ] **Step 6: Commit:** `feat: enquiry panel and validated visit form (demo-only success)`

---

### Task 9: Residences list

**Files:**
- Create: `src/app/[locale]/residences/page.tsx`, `src/components/residences/FilterBar.tsx`, `src/components/residences/ResidencesTable.tsx`, `src/components/residences/UnitCard.tsx`, `src/lib/filters.ts`
- Modify: messages
- Test: `tests/lib/filters.test.ts`

**Interfaces:**
- Produces: `parseFilters(sp: Record<string, string | string[] | undefined>, known: string[]): UnitFilter`. `known` is the list of published building slugs, which keeps the parser pure. It keeps only valid values: a known building slug, `bedrooms` from 1 to 9, `floorMin` and `floorMax` as positive integers (swapped when reversed), and a known status. A repeated param uses its first value.
- Markup contract for checks: each table row carries `data-unit-row` and `data-status="<status>"`; each phone card carries `data-unit-card`.

- [ ] **Step 1: Write the failing tests**

```ts
const known = ["a", "b"];
it("parses valid filters", () =>
  expect(parseFilters({ building: "a", bedrooms: "3", floorMin: "2", floorMax: "5", status: "sold" }, known))
    .toEqual({ building: "a", bedrooms: 3, floorMin: 2, floorMax: 5, status: "sold" }));
it("drops junk", () => expect(parseFilters({ building: "zzz", bedrooms: "x", status: "cheap" }, known)).toEqual({}));
it("swaps a reversed floor range", () => expect(parseFilters({ floorMin: "6", floorMax: "2" }, known)).toEqual({ floorMin: 2, floorMax: 6 }));
it("uses the first value of a repeated param", () => expect(parseFilters({ status: ["sold", "available"] }, known)).toEqual({ status: "sold" }));
```

- [ ] **Step 2: Run to verify they fail, implement, run to verify they pass**

- [ ] **Step 3: Build the screen**

- **Data:** the page reads `searchParams`, then `parseFilters`, then `listUnits`.
- **FilterBar:** a GET `<form>` with building, bedrooms, floor from and floor to, status, and an Apply button so it works without JavaScript. With JavaScript, `onChange` calls `requestSubmit()`. On phones it sits inside a "Filters" sheet. Show a units count.
- **Desktop (≥1024):** `ResidencesTable` with the columns Building, Unit, Floor, Layout, Beds, Baths, Area (m²), Status and View.
- **Phones:** `UnitCard`s.
- **Rows:** sold units stay listed with their status. Each row links to its residence URL.
- **No results:** an empty result shows `residences_empty`.
- **Message keys:** `residences_title`, `residences_count` (plural), `residences_empty`, `filter_building`, `filter_bedrooms`, `filter_floor_from`, `filter_floor_to`, `filter_status`, `filter_all`, `filters_button`, `filters_apply`, and the `col_*` keys.

- [ ] **Step 4: Smoke checks**

```bash
curl -s http://localhost:8787/en/residences | grep -c 'data-unit-row'
curl -s "http://localhost:8787/en/residences?status=sold" | grep -c 'data-status="available"'
curl -s "http://localhost:8787/en/residences?building=c" | grep -c 'data-unit-row'
```

Expected: `28` (16 units in A + 12 in B, counted on table rows only), then `0`, then `0`.

- [ ] **Step 5: Screen check (390 and 1440, en and ar):** the table at 1440 and the cards at 390; status words appear next to the dots; no price column.

- [ ] **Step 6: Run the design detector once:** `/Users/admin/.claude/skills/impeccable/scripts/impeccable detect --json --changed`. Fix any finding that breaks DESIGN.md or the brief; record any it raises that the brief overrides as a ruling.

- [ ] **Step 7: Commit:** `feat: residences list with filters`

---

### Task 10: Arabic pass, full checks and deploy

**Files:** fixes only, wherever the checks point.

- [ ] **Step 1: Arabic and layout pass**

In `playwright-cli`, run every screen at 360, 390, 768 and 1440 px in `/en` and `/ar`. Expected:
- no horizontal scroll;
- chevrons and sheets mirror in Arabic, but stills and regions do not;
- codes, m², phone numbers and dates read left to right;
- Arabic labels are neither uppercased nor tracked;
- every text pair meets 4.5:1 (spot-check muted on surface and the status words).

- [ ] **Step 2: Keyboard and reduced-motion pass**

Expected:
- Tab alone reaches every building, floor, unit, room dot and form field, with the accent ring visible;
- with reduced motion emulated (Chrome DevTools rendering panel in the browser pane), transitions are 200 ms fades and the dots don't pulse.

- [ ] **Step 3: Whole suite**

Run: `npm test && npx tsc --noEmit && npx eslint src tests --quiet`
Expected: all pass, with no output from tsc or eslint.

- [ ] **Step 4: Deploy and throttled run**

Run: `npm run deploy` (the Worker has no `ENQUIRY_DEMO`, so production enquiries report "unavailable").

Then, on the workers.dev URL in the browser pane with DevTools throttled to 3 Mbps and the cache disabled, walk Compound → Tower → floor → Residence → Room → Book a Visit. Expected:
- the flow completes with no blank frame (spec §15, week 2 exit test);
- the Compound page's first-load transfer is 1.5 MB or less;
- each transition loads 500 KB or less;
- `/_next/image` returns `image/avif` (this also settles the Task 2 Step 7 fallback).

Record the numbers in `docs/spikes/2026-12-01-prototype-budget.md` and note that placeholders weigh less than real renders, so Plan 5 repeats the check with real renders.

- [ ] **Step 5: Commit:** `chore: Arabic and accessibility pass, prototype budget check`
