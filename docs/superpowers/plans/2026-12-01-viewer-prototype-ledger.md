# SDD ledger — plan: /Users/admin/Desktop/nexlor/projects/Interactive-Real-Estate/docs/superpowers/plans/2026-12-01-viewer-prototype.md
Spec: docs/superpowers/specs/2026-12-01-compound-sales-site-design.md (+ binding brief docs/frontend-brief.md, DESIGN.md map, .impeccable/design-full.md)
Setup: Ruling: no separate worktree; branch plan-2-viewer in the project folder (as Plan 1) — single working copy, main untouched until merge — cost if wrong: none.
Global constraints for dispatches: .superpowers/sdd/2026-12-01-viewer-prototype/global-constraints.md (copied verbatim from the plan).
Pre-flight:
| Tasks | Produces → consumes | Finding |
| T1→T3..T9 | Ltr, buttonClass, Link/usePathname, LogoPlaceholder(name prop) | consistent; T3 feeds name from getProject |
| T1→T8 | header Book a Visit → /visit | /visit exists only from T8; interim 404 inside the branch — accepted |
| T2→T3..T9 | types + @/data accessors + pathBBox/BBox | consistent (FloorSummary.units carry typeName for T4 FloorPanel; listUnits sort floor desc matches T2 test) |
| T3→T4,T5 | Stage, HotspotLayer(onActivate id+BBox), PickerSheet(PickerRow), StatusLabel, ActionPair, ComingSoonPanel | consistent |
| T3/T4→T6 | callers of HotspotLayer/PickerSheet/FloorPanel gain intent/go | consistent; T6 lists those files |
| T6→T7 | Stage wraps image in ViewTransition share="stage-crossfade"; T7 needs share="room-fade" | CONFLICT: Stage has no prop for the class. Ruling below |
| T5→T7 | room hrefs, unitForResidence | consistent |
| T3→T8 | ActionPair(whatsappText, whatsappNumber, enquiry{unitCode?,summary}) → EnquiryPanel(open,onClose,unitCode?,summary,whatsappHref) | consistent; ActionPair builds whatsappHref and becomes a client component |
| T2→T9 | listUnits/UnitFilter; parseFilters(sp, known) | consistent after plan fix 7fd963a |
| T1,T6,T7 globals.css | tokens, then VT rules, then room fade | sequential, no clash |
Per-task self-consistency: T1 ok (parity test covers new keys); T2 ok (Render.src test red until Step 6, stated); T3 ok (3 role=button incl. coming-soon C); T4 ok (8 floor regions in A); T5 ok; T6 ok (zoom test values re-derived: 2.53125/0/0 and 4/1536/864); T7 ok after ruling; T8 ok (date window UTC); T9 ok (28 rows = 16+12); T10 ok. No plan-mandated assert-nothing tests or duplicated logic.
Pre-flight: Ruling: Stage takes `transitionClass?: "stage-crossfade" | "room-fade"` (default "stage-crossfade") passed to ViewTransition `share`; Task 6 adds it, Task 7 passes "room-fade" — spec §5.2/brief require different motions per level — cost if wrong: one prop rename.
Task 1: dispatched implementer (sonnet), BASE 7fd963a, agent a0d3173e2f98c33aa
Task 1: implementer DONE_WITH_CONCERNS (observations only: font var aliasing, logo truncation at 390, menu Book a Visit primary, expected 404s, untracked .playwright-cli/) → review
Ruling: .playwright-cli/ (screen-check tool output) goes into .gitignore in Task 2's commit — keeps tool scratch out of git, avoids a controller edit — cost if wrong: none.
Task 1: review: spec ❌ + 2 Important (Arabic glyphs on EN pages fall back to system font — globals.css --font-ui lacks Plex Arabic fallback; logo link < 44px touch target). ⚠️ Arabic screenshots checked by controller: RTL mirroring correct → not a gap.
Task 1: minor (deferred): LogoPlaceholder text-[14px] arbitrary value instead of text-small token
Task 1: minor (deferred): nav links array duplicated in AppHeader.tsx and MenuSheet.tsx
Task 1: minor (deferred): LanguageSwitch href={pathname} drops query string and hash
Task 1: minor (deferred): MenuSheet dialog stays modal-open but hidden if viewport crosses 1024px while open
Task 1: minor (deferred): LanguageSwitch "|" separator is a plain text node (consider aria-hidden)
Task 1: minor (deferred): primary button has only an active (pressed) state, no hover state
Task 1: fix round 1/5 (2 addressed, 0 open — Arabic font fallback in --font-ui/--font-display; logo link min-h-11; commits 6df9f37..c125396)
Task 1: complete (commits 7fd963a..c125396, review clean)
Task 2: dispatched implementer (sonnet), BASE c125396
Task 2: implementer DONE_WITH_CONCERNS (commit 97ee453). Ruling: 22 placeholders, not 23 — the plan's own values give 1 aerial + 2 towers + 4 cutaways + 15 rooms = 22; the "23" was a plan arithmetic slip — cost if wrong: none. Concern carried to review: accessor tests' RED not observed (impl written first); Step 7 local IMAGES binding returned 200 image/avif (Task 10 fallback not needed); Node MODULE_TYPELESS_PACKAGE_JSON warning when running the script.
Task 2: review ✅ approved. ⚠️ (test/tsc/eslint/preview evidence) resolved by controller: report lines 9-19 carry commands and outputs — not a gap.
Task 2: minor (deferred): "hides types of an unpublished building" test passes without the published check (c has no types) — plan-level test weakness
Task 2: minor (deferred): status rule, getUnit hiding unpublished, availableCount and listBuildings ordering untested
Task 2: minor (deferred): accessors return mock objects by reference (mutable shared state) — moot after Plan 3
Task 2: minor (deferred): Node MODULE_TYPELESS_PACKAGE_JSON warning when running scripts/make-placeholders.ts
Task 2: complete (commits c125396..97ee453, review clean)
Task 3: dispatched implementer (opus — foundational viewer components need design judgment), BASE 97ee453
Task 3: implementer DONE_WITH_CONCERNS (commit faf90dc). Concerns: grep -c line-count smoke checks; added CompoundView.tsx client component; extras placeBeside (+4 tests), display line-heights, StatusLabel children, extra message keys, LogoPlaceholder picks locale itself; picker drags by handle; tooltip beside A may overlap B; 1024x768 project name overlaps bottom of A/B; Arabic plural digits not wrapped in Ltr.
Ruling: smoke checks from Task 4 on count occurrences with `grep -o 'PATTERN' | wc -l` instead of the plan's `grep -c` — server HTML is one line, so -c counts lines not matches — cost if wrong: none.
Ruling: Task 6's Compound-screen callers live in src/components/compound/CompoundView.tsx (client component Task 3 added), not page.tsx — cost if wrong: Task 6 edits one more file.
Task 3: review: 1 Important (PickerSheet ResizeObserver pushes an open sheet off-screen after crossing lg and back). ⚠️ resolved by controller: focus ring visible on SVG path (t3-en-1440-focus.png); buttonClass min-h-12 (48px); Arabic display weight 600 (globals.css:66); touch drag → Task 10 device pass.
Ruling: Arabic plural counts with bare Western digits stay unwrapped — isolated digits render correctly in RTL; <Ltr> is required for mixed strings (codes like 7A, m², phones, dates) — cost if wrong: switch to t.rich tags later.
Task 3: minor (deferred): PickerSheet dragged.current only resets on pointer-down, so keyboard Enter on the handle is ignored after a drag
Task 3: minor (deferred): placeBeside fit test uses GAP but clamp uses EDGE (tooltip may overlap region by up to 4px); above/below fallback untested
Task 3: minor (deferred): published building with 0 available shows status "sold" dot
Task 3: minor (deferred): CompoundView receives full Building[] incl. floors but uses floors.length (payload size)
Task 3: minor (deferred): ComingSoonPanel rendered closed on SSR with empty name/WhatsApp text ("…more about .")
Task 3: minor (deferred): RegionTooltip placement not recomputed on resize while visible
Task 3: minor (deferred): 1024x768 project name overlaps bottom of buildings A/B slightly
Task 3: fix round 1/5 (1 addressed, 0 open — sheetTravel guard skips 0-height measurement; commits faf90dc..1962a92)
Task 3: complete (commits 97ee453..1962a92, review clean)
Task 4: dispatched implementer (sonnet), BASE 1962a92
Task 4: implementer DONE_WITH_CONCERNS (commit 5034332): unit links 404 until Task 5 (expected); PickerSheet gained optional defaultOpen (floor route opens the sheet on phones — matches brief 'FloorPanel as the sheet's open state'); open sheet hides ~70% of tower on phones; Arabic plural row text may be tight at 390.
Task 4: review: spec ❌ + 2 Important (FloorIndex links h-9 = 36px < 44px; phone floor-route sheet rows omit layout name). ⚠️ screenshots resolved by controller (t4-ar-1440-floor7: index at end edge, panel mirrored, layout names present; t4-en-390-floor7: confirms missing layout name).
Task 4: minor (deferred): Coming soon page in [building]/page.tsx duplicates ComingSoonPanel content instead of sharing a body component
Task 4: minor (deferred): on phones the "All floors" row is the only way back to the floor list and sits last; sheet title is floor_label on floor routes
Task 4: minor (deferred): FloorIndex/FloorPanel ship in the client bundle via TowerView (no client logic)
Task 4: minor (deferred): TowerView top-14/lg:top-18 duplicate the header height
Task 4: fix round 1/5 (2 addressed, 0 open — FloorIndex h-11; layout names in phone floor rows; commits 5034332..2423804). Controller confirmed tsc clean + 39/39 tests on 2423804.
Task 4: complete (commits 1962a92..2423804, review clean)
Task 5: dispatched implementer (opus — pinch/pan + draggable sheet + dot/list highlight), BASE 2423804
Task 5: implementer DONE_WITH_CONCERNS (commit d5f7d9c): floor_unit uses an <ltr> rich tag; dot pulse moved to CSS (useReducedMotion hydration); extra keys residence_alt/residence_details; lining numerals on residence heading; phone tab order differs from visual order (actions moved by CSS); pinch zooms around frame centre, no re-clamp on rotate; sheet shifts 6–19px after hydration; cutaway image not inside Stage.
Ruling (carry to Task 6): the Residence cutaway wrapper gets the same ViewTransition (name "stage", share "stage-crossfade") as Stage so Tower→Residence has a cross-fade pair — spec §5.2 requires zoom then cross-fade into the cutaway — cost if wrong: Tower→Residence shows only a plain swap.
Task 5: review ✅ approved. ⚠️ resolved by controller: other-building type → tests/data/index.test.ts "hides another building's type"; StatTrio inline per plan; no footer exists; dot drift measured ≤1px in report.
Task 5: Ruling (carry to Task 10): pinch has no single-pointer alternative (WCAG 2.5.1, Level A; plan-mandated gap) — Task 10 makes double-tap toggle 2× zoom / reset so one finger can zoom — cost if wrong: double-tap changes from reset-only to toggle.
Task 5: Ruling (carry to Task 10): device pass checks a short pan starting on a room dot does not navigate; suppress the click if it does.
Task 5: minor (deferred): phone focus order (handle → rooms → ActionPair) differs from visual order (ActionPair above rooms) — accepted trade-off of single-render DOM
Task 5: minor (deferred): pan does not resume after a pinch until the next touch; double-tap may misfire when a pan starts within 300ms
Task 5: minor (deferred): clamp and spring config duplicated in DraggableSheet.tsx and PinchPanStage.tsx
Task 5: minor (deferred): section and handle both labelled residence_details (handle needs an action label)
Task 5: minor (deferred): beds/baths bare numerals (consistent with the Western-digit ruling)
Task 5: minor (deferred): ResidenceCard ships full UnitType to the client; awaiting searchParams makes residence routes dynamic
Task 5: minor (deferred): at half snap the sheet's lower content is unreachable until full snap
Task 5: minor (deferred): roomLinks (?unit rule, dot percentages) untested; pinch zooms around frame centre; no pan re-clamp on rotate; sheet shifts 6–19px after hydration; lining numerals only on residence heading
Task 5: complete (commits 2423804..d5f7d9c, review clean)
Task 6: dispatched implementer (opus — transition engine + ViewTransition semantics), BASE d5f7d9c
Task 6: implementer DONE_WITH_CONCERNS (commit e60c57f): zoomTransform clamps (+3 tests); StageProvider moved to locale layout; unit rows keep Link navigation; FloorIndex plain links. Concerns: page UI disappears during the 400ms cross-fade and pops back; browser Back/Forward swap instantly (BackLink fades); phone aerial crop hides building A in placeholder geometry; Tower→Residence morph passes over the card; no decode() wait/spinner (spec §5.2 asks for it); impeccable motion-reviewer skipped.
Task 6: review: spec ❌ + 4 Important (3 plan-mandated). Rulings (spec §5.2 + brief MOTION are binding):
Task 6: Ruling: decode wait + spinner — the plan dropped spec §5.2's "cross-fade waits for decode(), spinner after 300 ms"; build it: go(href, region, next: Render) awaits the zoom AND the next still's decode (started by intent, or by go if intent never ran), shows a stage spinner after 300 ms, then pushes; unit rows route through go so Tower→Residence also waits — cost if wrong: slightly longer perceived delay on fast links.
Task 6: Ruling: page UI blink — overlay UI (everything above the stage: headings, nav lists, back links, FloorIndex, FloorPanel, sheets, residence card) is wrapped in its own named ViewTransition so it cross-fades above the stage group with the same 400/200 ms timings instead of vanishing — brief: "3D feel comes from transitions", a blink breaks it — cost if wrong: one extra named group per page.
Task 6: Ruling: zoom step — follow the brief ("Tower to residence: scale the tower image toward the selected floor, then cross-fade to the cutaway"): floor region taps and picker floor rows use go(floorHref, null) (fade only); unit rows (FloorPanel + phone floor sheet) use go(unitHref, <selected floor bbox>, cutawayRender); Compound→Tower keeps the building zoom (spec §5.2) — supersedes the pre-flight/ledger line that unit rows fade only — cost if wrong: zoom happens one step later than the plan text.
Task 6: minor (deferred): guard released before route commit; go(href,null) bypasses guard; no try/finally around await
Task 6: minor (deferred): no ::view-transition { pointer-events: none } — clicks during the fade are swallowed
Task 6: minor (deferred): phone zoom only 1.07–1.13× with placeholder geometry (recheck with real renders; consider skipping zoom below ~1.2×)
Task 6: minor (deferred): fadeMs unused at runtime; 400/200 duplicated in CSS
Task 6: minor (deferred): "preloaded but not used" console warnings from hover preloads; phone aerial crop hides building A (placeholder framing, spec §9)
Task 6: fix round 1 implementer interrupted by API rate limit (5-hour limit, resets 22:10 Asia/Beirut); uncommitted partial work in tree (13 files). Resumed via SendMessage at 20:20.
Task 6: fix round 1 implementer DONE_WITH_CONCERNS (commit 1b0e659): deviations go/intent optional sizes + next:null; spinner 300ms counted from zoom end; Compound picker rows and A/B/C links also via go. Concerns: zoomed floor stroke reads ~8px; browser Back instant (React popstate); spinner covers decode not slow RSC fetch; phone aerial crop (placeholder).
Task 6: fix round 1/5 (4 addressed, 0 open — decode wait + spinner; stage-ui overlay cross-fade; zoom moved to unit rows; isConnected check; commits e60c57f..1b0e659)
Task 6: minor (deferred): late-push "left" check only detects an unmounted stage (a reused Stage element could still be pushed)
Task 6: minor (deferred): a decode that never settles leaves the spinner on and go locked (no timeout)
Task 6: minor (deferred): busy reset right after push, so a very fast double tap could push twice
Task 6: minor (deferred): spinner covers image decode only, not a slow RSC payload; browser Back/Forward swap instantly (React popstate); zoomed floor stroke reads ~8px
Task 6: complete (commits d5f7d9c..1b0e659, review clean)
Ruling (carry to Task 7): room dots, room-list rows and RoomBar prev/next navigate through go(href, null, nextRoomImage) so the decode wait applies; the room page's UI sits in StageOverlay (stage-ui) so it cross-fades with residence's stage-ui pair — consistent with Task 6 rulings — cost if wrong: one more caller of go.
Task 7: dispatched implementer (sonnet), BASE 1b0e659
Task 7: implementer DONE_WITH_CONCERNS (commit 8c830ba): RoomBar rides the 400ms stage-ui cross-fade on room→room (name/counter ghost, arrows shift with name width); room dots preload on pointer-down only (hover drives highlight); BackLink.label now ReactNode.
Task 7: review: 2 Important (global arrow-key handler fires behind open MenuSheet dialog / will hijack Task 8 form inputs; keydown effect re-subscribes every render). ⚠️ visuals checked by controller: t7-ar-390-room.png correct RTL; t7-en-1440-fade-out.png confirms ink pass BUT RoomBar ghosting (overlapping "Kitchen"/"Bedroom", doubled arrow buttons) — confirmed real gap on the screen's core control → enters fix loop.
Task 7: minor (deferred): room dots preload only on pointer-down (hover drives highlight); arrow buttons don't preload on focus
Task 7: minor (deferred): single-room type gives prev/next to the same room (pointless fade) — hide or no-op when total === 1
Task 7: minor (deferred): "none" sentinel for a missing unit could collide with a unit coded "none"
Task 7: fix round 1 helper stopped when the previous session ended (uncommitted work in 5 files); resumed via SendMessage on 2026-12-03.
Task 7: fix round 1 implementer DONE (commit b8e879a): stepForEvent guard (+tests), ref subscribe-once, html[data-room-step] timed 700ms attribute makes stage-ui static on room→room. Concern: timed attribute approach (two simpler approaches failed).
Task 7: fix round 1/5 (3 addressed, 0 open — stepForEvent guard; subscribe once via ref; steady RoomBar room→room via html[data-room-step]; commits 8c830ba..b8e879a)
Task 7: minor (deferred): data-room-step attribute not cleared on RoomBar unmount — BackLink/Back within 700ms of a step makes the residence UI snap instead of fade, and the next Residence→Room bar entry snaps; one-line fix: removeAttribute in the effect cleanup (or clear on activeViewTransition.finished)
Task 7: complete (commits 1b0e659..b8e879a, review clean)
Task 8: dispatched implementer (sonnet), BASE b8e879a
Task 8: implementer DONE_WITH_CONCERNS (commit ce667fd): 78 tests; security-audit no confirmed findings (Plan 4 notes: validate unit against data, strip control chars from name before alerts, rate limiting); fixed country select width and blur-shift; concerns: blur adding an error can still shift layout under a submit click; form needs JS (no no-JS fallback). Controller check: .dev.vars not in commit, still ignored, ENQUIRY_DEMO absent from wrangler.jsonc.
Task 8: implementer agent kept re-waking on its own background work after committing ce667fd; stopped by controller (work already committed).
Task 8: review: spec ❌ + 1 Critical (unavailable state has no WhatsApp — production dead end) + 4 Important (no progressive enhancement: no-JS /visit submit GETs name+phone into the URL; server errors not focused/announced; closing enquiry dialog also closes ComingSoonPanel via React close propagation; clicking empty panel space / drag-to-backdrop closes and discards input) + spec ❌ unit summary not in <Ltr>. ⚠️ deployed vars resolved by controller: wrangler secret list shows only MONGODB_URI; deploys replace vars from wrangler.jsonc (no ENQUIRY_DEMO).
Task 8: Ruling: spec §7.3's 10 KB body limit is Plan 4's lead-endpoint work (the prototype stores nothing; every field is bounded) — carry to Plan 4 — cost if wrong: Next's 1 MB default until then.
Task 8: minor (deferred): blur that adds an error can shift layout under a submit click (reserve error-line height)
Task 8: minor (deferred): phone rule strips trunk zeros and all whitespace (undeclared in plan); Arabic-Indic digits rejected — consider normalising to ASCII (Plan 4)
Task 8: minor (deferred): visit-type error has no id/aria-describedby; country select never marked invalid and changing it doesn't clear a phone error
Task 8: minor (deferred): unit summary below WhatsApp on phones (wireframe puts it above); /visit pt-20 off spacing scale; panel edge border-muted vs line
Task 8: minor (deferred): focus lost on success (submit button unmounts; role=status still announces)
Task 8: minor (deferred): no tests for dateWindow month-end clamping, unit > 20 chars, repeated fields
Task 8: minor (deferred, Plan 4): validate unit against real data; strip control chars from name before alerts; rate limiting
Task 8: fix round 1 implementer DONE (commit 3c90a4f): 80 tests; splitCodes helper; evidence a–f in report; preview stopped.
Task 8: fix round 1/5 (6 addressed, 0 open — unavailable WhatsApp; formAction no-JS POST; focus first invalid; stopPropagation on nested close; backdrop pointerdown guard + min-h-full; splitCodes Ltr summary; commits ce667fd..3c90a4f)
Task 8: minor (deferred): no-JS invalid POST shows no inline field errors (seen/errs initialised from server state)
Task 8: minor (deferred): a drag starting on the backdrop and released over a field can still close the panel
Task 8: complete (commits b8e879a..3c90a4f, review clean)
Task 9: dispatched implementer (sonnet), BASE 3c90a4f
Task 9: implementer DONE_WITH_CONCERNS (commit 2d78673): 85 tests; detector []; unitHref moved to src/lib/unitHref.ts (server page can't call a client file's export); smoke must count '<tr data-unit-row' (bare attr also matches RSC payload); extra keys filters_close/filters_clear/view_residence.
Task 9: Ruling: parseFilters receives ALL building slugs as `known` (not only published) — the plan's interface said published-only but its own smoke check expects ?building=c to give 0 rows; with all slugs, an old link to unpublished C shows an honest empty state with "Clear filters" instead of silently listing all 28 (listUnits already excludes unpublished) — cost if wrong: the building select can't display C as selected.
Task 9: review: spec ❌ + 1 Important (table has no caption/aria-label). ⚠️ (count-line not re-screenshotted; Arabic plural forms untested) → controller asks for evidence in the fix round.
Task 9: minor (deferred): no-JS phones can't filter (Filters button needs JS below lg)
Task 9: minor (deferred): FilterBar backdrop guard closes on the dialog's own padding clicks; open dialog stays modal if viewport grows to lg
Task 9: minor (deferred): per-card getTranslations/getLocale calls; table/card link+lookup duplication; unused select ids
Task 9: minor (deferred): ?building=c leaves the building select on "All" while the list is empty (Clear filters link mitigates); card floor number not in <Ltr>
Task 9: fix round 1 implementer DONE (commit c22b860): sr-only caption; tests/i18n/plurals.test.ts characterisation (passed first run, forms already right); shots t9-fix-*.
Task 9: fix round 1/5 (3 addressed, 0 open — sr-only caption; t9-fix shots; Arabic plural characterisation test; commits 2d78673..c22b860)
Task 9: minor (deferred): plurals test uses createTranslator defaults, not the app request config (pins strings, not served output)
Task 9: complete (commits 3c90a4f..c22b860, review clean)
Task 10: dispatched implementer (opus — whole-site accessibility/Arabic pass, two carried rulings, deploy + budget), BASE c22b860
Task 10: implementer DONE_WITH_CONCERNS (commits 86c959f, 25adecf, 784133e): double-tap 2×/reset (WCAG 2.5.1, TDD); contrast fixes (floor index 3.28→5.2, phone compound subtitle 3.7→6.0); 200ms root fade under reduced motion; pan from a room dot does not navigate (no code needed); deployed; 3 Mbps: first load 457/465 KB, largest transition 42 KB, no blank frames, LCP 1.7s (heading). Concerns: AVIF only ≤1200px wide (Cloudflare limit; 1920/3840 served WebP); deployed form not submitted (needs user OK); residence WhatsApp button reads "WhatsApp us" not spec §5.3 "Ask for the price on WhatsApp"; native date-picker button keeps Chrome's focus ring.
Task 10: Ruling: accept WebP above 1200px for the prototype (Cloudflare Images' AVIF width limit); surface to the user — Plan 3/5 decides whether real renders get pre-encoded AVIF in R2 — cost if wrong: larger 1920/3840 transfers than the brief's AVIF intent.
Task 10: Ruling: deployed-form submission not exercised — submitting a form on the live site needs the user's OK; production has no ENQUIRY_DEMO (secret list + wrangler vars checked) and the unavailable state was verified locally with --var ENQUIRY_DEMO:0 — cost if wrong: an unseen production-only form error.
Task 10: Ruling (to final review): residence WhatsApp label must read "Ask for the price on WhatsApp" (spec §5.3 call, key whatsapp_ask_price exists) — include in the final review fix wave.
Task 10: review ✅ approved. ⚠️ resolved/carried: dot-pan verified only in Chrome emulation (real iOS/Android unverified — note to user); deployed form not submitted (ruled); desktop first-load network never went quiet in 90s (possible polling/prefetch — pointed at final review); Beirut-location claim unverifiable.
Task 10: minor (deferred): double-tap detection is time-only (no distance limit; quick re-grab while panning resets zoom)
Task 10: minor (deferred): double-tap on a room dot navigates first, so zoom only from non-dot areas; desktop mouse drag starting on a dot hits native link drag
Task 10: minor (deferred): budget doc "10–30× heavier" is an estimate presented as a number; per-step transition totals may understate (RSC in router cache)
Task 10: minor (deferred): phone bottom scrim now 360px on Compound/Room/Residence — recheck with real renders (Plan 5)
Task 10: complete (commits c22b860..784133e, review clean)
Final: whole-branch review dispatched (opus)
Final: review (opus): Ready "With fixes". 0 Critical, 5 Important: (1) ActionPair label "WhatsApp us" vs spec §5.3 "Ask for the price on WhatsApp" on Residence/Room; (2) LanguageSwitch drops ?unit= and filters; (3) Amenities/Location header links 404 (+2 console 404s per load); (4) Residence→Room go() has no spinner/guard/left-check (no Stage there; per-instance busy refs); (5) double-tap toggles during pans. Network "never quiet" = not a real loop (no interval/effect prefetch; live check went quiet).
Final: Ruling: Amenities and Location get minimal localized "Coming soon" pages (title, one line, back to compound) instead of dropping the links — the brief's header names both links — cost if wrong: two thin pages until their plan builds them.
Final: Ruling: fold three cheap items into the single fix wave — decode timeout cap (part of fix 4), data-room-step cleanup on RoomBar unmount, Arabic terminology consistency (الشقق/الوحدات السكنية, m²/م², tanween) — all visitor-visible and one-liners — cost if wrong: slightly larger fix diff.
Final: fix wave dispatched (opus), FIX_BASE 784133e
Final: fix wave interrupted by API rate limit (uncommitted partial work on items 4–5 in 7 files); resumed via SendMessage at 17:57.
Final: fix wave DONE_WITH_CONCERNS (commits 55cefb0, 2caf989, 3809896, 827b547, d058c35, c7e34be, e1d481a): 95 tests; detect []; redeployed version 7bed4f41 (no ENQUIRY_DEMO); live /en /ar 200, no 4xx, no console errors.
Final: Ruling: accept item 6 deviation — RoomBar remounts on each room change, so removing data-room-step on unmount would undo the room→room steadiness; tagging the step's view transition "room-step" via router.push transitionTypes leaves nothing to leak — supersedes the ledger's removeAttribute ruling — cost if wrong: relies on React transition types support (Chromium/Safari; others get plain swaps).
Final: Ruling: accept item 7 area deviation — only the number is isolated (<Ltr>118</Ltr> م²) because isolating the whole "118 م²" made Arabic read unit-first (measured); flag for the developer's Arabic review — cost if wrong: one Ltr placement to revisit.
Final: concerns carried: spinner centred on viewport (sits right of the cutaway centre on desktop Residence); a pending go (≤8 s) can still push if the visitor leaves and returns to the same Residence URL; useTransition spinner not done.
Final: fix-wave re-review clean (7/7 addressed; minors: provider context object re-renders, same-URL return within 8s on Residence, :active-view-transition-type support). Final review clean.
