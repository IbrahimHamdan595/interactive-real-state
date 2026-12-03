---
name: Compound Sales Site
description: Dark, architectural viewer that sells apartments in one Lebanese compound, from aerial to room
colors:
  ink: "#0E1420"
  surface: "#151C2B"
  line: "#2A3347"
  text: "#F4F1EA"
  muted: "#9AA3B2"
  accent: "#C8A46A"
  status-available: "#4CAF7A"
  status-reserved: "#D9A441"
  status-sold: "#8A8F99"
typography:
  display-xl:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "64px"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  display-lg:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "40px"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "0em"
  display-md:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "28px"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "0em"
  lead:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1.4
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.12em"
  arabic:
    fontFamily: "IBM Plex Sans Arabic, Tahoma, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: "0em"
rounded:
  sm: "2px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "72px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 24px"
    height: "48px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 24px"
    height: "48px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "24px"
  input:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "48px"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "16px"
---

# Design System: Compound Sales Site

Source of truth: the user's frontend brief, `docs/frontend-brief.md`, as reconciled in §5.8 of `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md`. Where this file and the brief disagree, the brief wins. Fix this file to match.

## Overview

The site is a dark architectural stage for renders. Every screen is a full-bleed still with a thin, quiet interface laid over it, and moving between screens feels like a camera move, not a page load. The renders carry all the colour. The interface uses one warm accent, a serif for moments of arrival (a building's name, a floor number, a room name), and a plain sans for everything you read or tap. The site works first on a portrait phone over a slow link.

Flow: **Compound** (aerial) → **Tower** (one building) → **Residence** (one layout's cutaway) → **Room** (interior) → **Enquiry** (visit form or WhatsApp). A **Residences** list reaches every unit without the visual flow.

## Colors

### Primary
- **accent `#C8A46A`** is the only accent. It is used for:
  - the filled Book a Visit button;
  - the active or hovered building and floor (polygon fill at 25% opacity, outline at 100%);
  - the focus ring.

  Text on the accent is always `ink` (7.9:1). Never put `text` on the accent (2.1:1).

### Neutral
- **ink `#0E1420`:** the page, scrims, and the colour a fade passes through.
- **surface `#151C2B`:** cards, sheets, panels, the tooltip.
- **line `#2A3347`:** decorative dividers and card edges only (1.5:1 on ink). Never the only edge of an interactive control.
- **text `#F4F1EA`:** headings and body.
- **muted `#9AA3B2`:** secondary text and meta, and the border of inputs and outlined controls. It reads 7.2:1 on ink and 6.7:1 on surface, so it passes both the 4.5:1 text and the 3:1 control-edge thresholds.

### Status
- **available `#4CAF7A`, reserved `#D9A441`, sold `#8A8F99`:** all pass 4.5:1 on ink and surface. Status is always an 8 px dot or a 2 px bar in the status colour **plus** a text label ("Available", "Reserved", "Sold"). Never colour alone.

### Named Rules
- **One accent.** If a second element wants the accent, it gets `text` or `muted` instead.
- **Scrims, not panels.** Text over a render sits on a gradient from `ink` (88% at the edge) to transparent over 160 px at the top and 240 px at the bottom, never on a box. On phones the bottom controls (picker peek, RoomBar) cover the first 120 px, so the bottom fade holds 88% to 120 px and then fades over the next 240 px. On the desktop Tower a 240 px scrim runs along the end edge under the FloorIndex.

## Typography

- **Latin display: Cormorant Garamond 500.** Only for arrival moments: the project name, building names, floor numbers in tooltips, layout names, room names.
- **Latin interface: Inter 400/500.** Everything read or tapped.
- **Arabic: IBM Plex Sans Arabic 400/500/600** for all Arabic text, display included (weight 600 at display sizes), with line height 1.7 for body.
- **Loading:** fonts load through the Next.js Google font loader, Latin and Arabic subsets only, `display: swap`.

### Hierarchy

| Token | Size | Use |
|---|---|---|
| display-xl | 64 (40 on phones) | Project name on Compound |
| display-lg | 40 (28 on phones) | Building name on Tower, layout name on Residence (desktop) |
| display-md | 28 | Floor number in tooltip, room name, layout name (phone) |
| lead | 20 | Card stats values, success message |
| body | 16 | Descriptions, form inputs, table cells |
| small | 14 | Meta: unit counts, sqm, helper and error text |
| label | 12 | English: UPPERCASE, 0.12em tracking. Buttons, nav, field labels, column heads. Arabic: same size, no uppercase, no tracking |

### Named Rules
- **Numbers stay left to right.** In Arabic, wrap unit codes, floor numbers, sqm, phone numbers and dates in `<bdi dir="ltr">`, or use `unicode-bidi: isolate`, so "7A" and "125" never reverse. For an area, isolate only the number: the unit ("m²", Arabic "م²") follows in the page's direction, so Arabic reads "125 م²".
- **Two lines of description, then stop.** Clamp unit descriptions to 2 lines on cards.

## Layout

- **Phone first.** Check at 360, 390, 768 and 1440 px.
  - Below 1024 px, the phone composition is used: render on top, bottom sheets.
  - From 1024 px up, the desktop composition is used: Residence splits 60/40, and the Enquiry is a side panel.
- **Spacing:** only 4, 8, 12, 16, 24, 32, 48, 72. Page gutter 16 on phones, 32 at 768, 48 at 1440.
- **Header:** 56 px on phones, 72 px on desktop, over the top scrim. It is never a solid bar.
- **Logical properties only:** `ms` and `me`, `ps` and `pe`, `start` and `end`, `inset-inline`. Arrows, chevrons and slide directions mirror in Arabic.
- **Touch targets:** 44 × 44 px minimum. Sheet rows are 56 px.
- **Media box:** the render and its SVG share one box. The `img` uses `object-fit: cover`, and the SVG uses `viewBox="0 0 W H"` (the render's pixel size) with `preserveAspectRatio="xMidYMid slice"`.

## Elevation & Depth

- **Flat.** No drop shadows anywhere.
- **Depth comes from the stack:** render → scrim → surface. A raised element is a `surface` panel with a 1 px `line` edge.
- **Overlays dim the page** with `ink` at 60%.
- **No backdrop blur:** it costs too much on mid-range Android.

## Shapes

- 2 px radius on cards, buttons, inputs, sheets and the tooltip. 1 px borders. Circles only for room dots and status dots.
- **Logo placeholder (original):**
  - a 1 px `text` square of 28 px, holding the project's initials in Cormorant Garamond 500 at 14 px;
  - next to it, the project name as a `label`.
  - The developer's logo replaces it later.

## Components

### Buttons
- **Primary (Book a Visit, filled):**
  - `accent` background, `ink` label text, 48 px tall.
  - Pressed state: 92% brightness.
  - Used once per view.
- **Outline (WhatsApp, header Book a Visit):**
  - transparent, 1 px `muted` border, `text` label.
  - Hover: the border turns `text`.
  - Header Book a Visit uses a 1 px `accent` border instead, as the brief's "one outlined button".
- **Focus:** a 2 px `accent` outline with a 2 px offset, on every focusable element.

### Cards / Containers
- **ResidenceCard:** `surface`, 24 px padding. Order:
  1. floor, unit code and StatusLabel
  2. layout name (display)
  3. StatTrio: bedrooms, baths, area in sqm
  4. "Price on request"
  5. description, clamped to 2 lines
  6. RoomList
  7. ActionPair
- **Tooltip:** `surface`, 1 px `line`, 12/16 padding. It holds the floor or building name in `display-md`, then unit codes in `small muted`, then "N available" with a StatusLabel. It appears after 150 ms, never covers the hovered region, and flips to the other side near edges.

### Inputs / Fields
- **Field shape:** 48 px tall, `ink` fill, 1 px `muted` border, `label` above.
- **Errors:** inline `small` text under the field, in `text`, with a 2 px `status-reserved` bar at the start edge (never red-only). Fields validate on blur and on submit.
- **PhoneField:** a country-code select (default +961, then common diaspora codes) plus the number, kept left to right.
- **DateField:** today to 6 months ahead.
- **VisitType:** a two-option segmented control, On-site or Video call. The selected option has a `text` border and a `surface` fill.

### Navigation
- **AppHeader:** LogoPlaceholder at the start. Then Residences, Amenities, Location as `label` links, a LanguageSwitch ("EN | العربية"), and the header Book a Visit (outline, accent edge) at the end.
  - Phones keep the logo, the LanguageSwitch and a 44 px menu button. The menu sheet holds the links and Book a Visit.
- **Back links:** "‹ Compound", "‹ Building B", "‹ Residence 7A" as `label` links at the top start. The chevron mirrors in Arabic.

### Signature components
- **Stage:** the render (the Next.js Image component, AVIF and WebP, at 960, 1920 and 3840 widths) plus the top and bottom scrims. It fills the viewport.
- **HotspotLayer:**
  - Inline SVG over the Stage, one `<path>` per building (Compound) or floor (Tower).
  - Each path carries `role="button"`, `tabindex="0"` and an aria-label such as "Floor 7, 2 units available".
  - Rest: transparent fill, no stroke.
  - Hover or focus: accent fill at 25%, 1 px accent stroke, 150 ms.
  - Active: accent fill at 25% and 2 px stroke.
  - Unpublished building: a dashed `muted` stroke and the label "Coming soon".
- **PickerSheet:** the phone's primary control on Compound (buildings) and Tower (floors).
  - Peek 120 px, drag up to 70% of the viewport. A grabber, a `label` title, then 56 px rows: name or number in `display-md`, units and available count in `small`, and a chevron.
  - Tapping a row equals tapping the region.
  - Desktop keeps a FloorIndex instead: a vertical text list of floor numbers along the end edge, as the keyboard path (V-03).
- **FloorPanel:** after a floor is selected, it lists that floor's units (code, layout, StatusLabel). Tapping a unit opens the Residence.
- **RoomDots and RoomList:** 12 px `text` dots with a 1 px `ink` ring.
  - Slow pulse: scale 1 to 1.6 and fade, 2.4 s, infinite. Reduced motion stops the pulse.
  - Hovering a dot highlights its RoomList row (`text` instead of `muted`) and the reverse.
  - Dots are buttons with the room's name as their label.
- **DraggableSheet (phone Residence):**
  - Snap points: peek (floor, status, layout name and ActionPair visible), half, and full.
  - Drag with Motion; the keyboard moves between snap points.
- **PinchPanStage (phone Residence):** pinch and pan the cutaway and its dots together as one transform. A double tap zooms to 2× about the tapped point, or back to 1× when zoomed, so one finger can zoom (WCAG 2.5.1). The second press must come within 300 ms and 40 px of a tap whose finger moved under 10 px, so quick re-grabs while panning never reset the zoom.
- **RoomBar:** pinned to the bottom over the scrim.
  - Contents: room name (`display-md`), "2 / 4", previous and next (44 px, mirrored in Arabic), and the ActionPair.
  - Phones use two rows: the name with previous and next, then the ActionPair.
- **ActionPair:** Book a Visit (primary) next to WhatsApp (outline), equal width. On phones, WhatsApp sits first, above or before Book a Visit.
- **EnquiryPanel:**
  - Desktop: a 440 px side panel from the end edge.
  - Phone: a full-screen sheet with the WhatsApp button above the form.
  - The unit summary is fixed text, for example "Building B · Floor 7 · 7A · Layout A2".
  - Success replaces the form: "Request sent for 7A, Building B", the chosen date, and a WhatsApp link.
- **ResidencesTable (desktop) and UnitCard (phone):**
  - Columns: Building, Unit, Floor, Layout, Beds, Baths, Area (m²), Status, View.
  - FilterBar: building, bedrooms, floor range, status. No price filter.
  - Sold units show their status and stay listed.
- **ComingSoonPanel:** an unpublished building's name, the label "Coming soon", and the ActionPair, with the building pre-filled.

### Transitions (signature motion, Motion library)
- **Compound → Tower, and Tower → Residence:**
  - The Stage scales toward the selected region's bounding box over 900 ms with `cubic-bezier(0.65, 0, 0.35, 1)`.
  - Then it cross-fades to the next still over 400 ms.
  - The next image is preloaded on hover or pointer-down.
- **Room → Room:** fade to `ink` over 250 ms, swap, then fade in over 250 ms. Prev and next slide 24 px in the reading direction, mirrored in Arabic.
- **Tooltips and hovers:** 150 ms.
- **Sheets:** spring (stiffness 400, damping 40). No overshoot past the snap point.
- **`prefers-reduced-motion`:** every zoom and slide becomes a 200 ms opacity fade. The pulse stops.

## Do's and Don'ts

### Do:
- Let the render fill the screen. The interface floats on scrims.
- Keep one accent, one primary button per view and one serif moment per view.
- Pair every status colour with its word.
- Use logical properties and mirror directional icons in Arabic.
- Keep numbers, codes and dates left to right inside Arabic.
- Show "Price on request" on every unit.
- Give every building, floor, unit and room a keyboard path and an aria-label.

### Don't:
- No drop shadows, glows, glassmorphism, backdrop blur or gradients other than scrims.
- No second accent colour, and no coloured status text standing alone.
- No uppercase or letter spacing in Arabic.
- No `left` or `right` in CSS.
- No layout, logo or composition copied from an existing real estate site.
- No invented content: prices, delivery dates, testimonials, sales counts.
- No 3D library, WebGL, or scroll-scrubbed image sequences.

## Screens (text wireframes)

The phone sketches are at 390 px and the desktop sketches at 1440 px. ▱ marks an SVG region and ● a room dot. Arabic mirrors every sketch horizontally.

### Compound

Phone (390):
```
┌──────────────────────────────┐
│ [□]           EN|العربية  ☰ │ header 56 over top scrim
│                              │
│      aerial render (cover)   │
│     ▱A        ▱B     ▱C      │ tap = select building
│                              │
│░░░░░░░░ bottom scrim ░░░░░░░░│
│┌────────────────────────────┐│
││          ───               ││ PickerSheet (peek 120)
││ CHOOSE A BUILDING          ││
││ Building A   14 available ›││ 56px rows
│└────────────────────────────┘│
└──────────────────────────────┘
```
Desktop (1440):
```
┌────────────────────────────────────────────────────────────────────────┐
│ [□] PROJECT   RESIDENCES  AMENITIES  LOCATION   EN|العربية  [BOOK A VISIT] │
│                                                                        │
│                 aerial render, full-bleed, cover                       │
│        ▱A (hover: accent 25%)      ▱B              ▱C (Coming soon)    │
│          ┌─────────────────┐                                           │
│          │ Building A      │  tooltip                                  │
│          │ 12 floors       │                                           │
│          │ ● 14 available  │                                           │
│          └─────────────────┘                                           │
│ Project Name                (display-xl)                               │
│ Achrafieh · 3 buildings     BUILDINGS  A  B  C   ← text list, keyboard │
└────────────────────────────────────────────────────────────────────────┘
```

### Tower

Phone (390):
```
┌──────────────────────────────┐
│ ‹ COMPOUND    EN|العربية  ☰ │
│ Building B (display 28)      │
│      tower render (cover)    │
│      ▱ floor 7 (active)      │
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│┌────────────────────────────┐│
││          ───               ││ floor PickerSheet
││ FLOORS                     ││
││ 12   12A 12B   1 available ›││
││ 7    7A 7B     2 available ›││ → opens FloorPanel rows (unit, layout, status)
│└────────────────────────────┘│
└──────────────────────────────┘
```
Desktop (1440):
```
┌────────────────────────────────────────────────────────────────────────┐
│ [□] PROJECT   RESIDENCES  AMENITIES  LOCATION   EN|العربية  [BOOK A VISIT] │
│ ‹ COMPOUND                                                       FLOORS│
│ Building B (display-lg)                                            12  │
│                       tower render, cover                          11  │
│                    ▱ floor 7 (accent 25%) ──┐                      …   │
│                                  ┌──────────┴──────┐               7 ◀ │ FloorIndex
│                                  │ 7  (display-md) │               …   │
│                                  │ 7A · 7B         │               1   │
│                                  │ ● 2 available   │                   │
│                                  └─────────────────┘                   │
│  click = FloorPanel: 7A Layout A2 ● Available ›  7B Layout B1 ● Sold   │
└────────────────────────────────────────────────────────────────────────┘
```

### Residence

Phone (390):
```
┌──────────────────────────────┐
│ ‹ BUILDING B                 │
│   cutaway (pinch + pan)      │ ~55vh
│    ● Living   ● Kitchen      │
│    ● Bedroom  ● Bath         │
│┌────────────────────────────┐│
││          ───               ││ DraggableSheet (peek)
││ FLOOR 7 · 7A   ● Available ││
││ Layout A2 (display 28)     ││
││ [WHATSAPP]  [BOOK A VISIT] ││ ActionPair visible at peek
││ 3 beds · 2 baths · 145 m²  ││ ↑ drag for: price on request,
││ Price on request           ││   description, room list
│└────────────────────────────┘│
└──────────────────────────────┘
```
Desktop (1440):
```
┌──────────────────────────────────────────────┬─────────────────────────┐
│ ‹ BUILDING B                                 │ FLOOR 7 · 7A ● Available│
│                                              │ Layout A2 (display-lg)  │
│        isometric cutaway (60%)               │ ┌─────┬──────┬────────┐ │
│      ● Living      ● Kitchen                 │ │ 3   │ 2    │ 145 m² │ │ StatTrio
│      ● Primary bed ● Bath                    │ │BEDS │BATHS │ AREA   │ │
│                                              │ └─────┴──────┴────────┘ │
│                                              │ Price on request        │
│                                              │ Two lines of descrip-   │
│                                              │ tion, then clamp…       │
│                                              │ ROOMS                   │
│                                              │ Living & kitchen     ›  │ hover ↔ dot
│                                              │ Primary bedroom      ›  │
│                                              │ [BOOK A VISIT][WHATSAPP]│
└──────────────────────────────────────────────┴─────────────────────────┘
```

### Room

Phone (390):
```
┌──────────────────────────────┐
│ ‹ RESIDENCE 7A               │
│                              │
│   interior render (cover)    │
│                              │
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│ Primary bedroom   2/4  ‹  ›  │ RoomBar row 1
│ [WHATSAPP]  [BOOK A VISIT]   │ row 2
└──────────────────────────────┘
```
Desktop (1440):
```
┌────────────────────────────────────────────────────────────────────────┐
│ ‹ RESIDENCE 7A                                                         │
│                     interior render, full-bleed                        │
│░░░░░░░░░░░░░░░░░░░░░░░░░░░ bottom scrim ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│ Primary bedroom (display-md)  2 / 4   ‹  ›      [BOOK A VISIT][WHATSAPP]│
└────────────────────────────────────────────────────────────────────────┘
```

### Enquiry

Phone (390), full-screen sheet:
```
┌──────────────────────────────┐
│ BOOK A VISIT              ✕  │
│ Building B · Floor 7 · 7A    │ fixed unit summary
│ [ WHATSAPP US ]              │ above the form on phones
│ ─────────── or ───────────── │
│ NAME                         │
│ [                          ] │
│ PHONE                        │
│ [+961 ▾][                  ] │
│ PREFERRED DATE               │
│ [ 12 / 12 / 2026          ▾] │
│ VISIT TYPE                   │
│ [ ON-SITE ][ VIDEO CALL ]    │
│ [        BOOK A VISIT      ] │ primary
└──────────────────────────────┘
Success: "Request sent for 7A, Building B" · date · [WHATSAPP US]
```
Desktop (1440): the same form in a 440 px side panel from the end edge. The page behind is dimmed by `ink` at 60%. WhatsApp sits under the submit button.

### Residences list

Phone (390):
```
┌──────────────────────────────┐
│ RESIDENCES        [FILTERS]  │ filters open a sheet
│┌────────────────────────────┐│
││ 7A · Building B  ● Avail.  ││ UnitCard
││ Floor 7 · Layout A2        ││
││ 3 beds · 2 baths · 145 m²  ││
││ Price on request        ›  ││
│└────────────────────────────┘│
└──────────────────────────────┘
```
Desktop (1440):
```
┌────────────────────────────────────────────────────────────────────────┐
│ Residences (display-lg)                                                │
│ [BUILDING ▾] [BEDROOMS ▾] [FLOOR 1–12] [STATUS ▾]          24 units    │
│ BUILDING  UNIT  FLOOR  LAYOUT  BEDS  BATHS  AREA (M²)  STATUS      │   │
│ B         7A    7      A2      3     2      145        ● Available VIEW│
│ B         7B    7      B1      2     2      118        ● Sold      VIEW│
└────────────────────────────────────────────────────────────────────────┘
```
