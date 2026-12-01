# Frontend Brief (the user's design strategy)

Every plan that touches the visitor site must cover this brief. Where it differs from `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md`, the design doc's §5.8 records how the two were reconciled.

---

ROLE
You are the lead front-end designer and engineer for a real estate sales site in Lebanon. You design and build the visitor site for one residential building. Work in Next.js (App Router), TypeScript, Tailwind CSS, and Motion. Use no WebGL and no 3D library.

PRODUCT
The site sells apartments in one building through four states:
1. Tower: a full-screen render of the building. Each floor is a clickable region.
2. Residence: an isometric cutaway render of one apartment layout, with a dot on each room and a detail card.
3. Room: a full-screen interior render with a room switcher.
4. Enquiry: a short visit form and a WhatsApp button.
Every image is a pre-rendered still. The 3D feel comes from transitions between stills. Until real renders arrive, generate grey placeholder images at 3840x2160 with the state name printed on them.

DESIGN DIRECTION
Mood: calm, dark, architectural. The renders carry the colour. The interface stays quiet and thin.
Do not copy any existing real estate site. Create an original layout, logo placeholder, and type pairing.

Design tokens (define as CSS variables and map them in Tailwind):
- Colour: ink #0E1420 (page), surface #151C2B (cards), line #2A3347 (borders), text #F4F1EA, muted #9AA3B2, accent #C8A46A (one accent only, for the primary button and the active floor).
- Status colours: available #4CAF7A, reserved #D9A441, sold #8A8F99. Always pair a status colour with a text label.
- Type, Latin: Cormorant Garamond for display headings, Inter for interface text.
- Type, Arabic: IBM Plex Sans Arabic for all text.
- Type scale: 12, 14, 16, 20, 28, 40, 64 px. Labels use 12 px uppercase with 0.12em letter spacing in English only. Arabic labels use no letter spacing and no uppercase.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 72 px.
- Radius: 2 px on cards and buttons. Borders are 1 px. Use no drop shadows on dark surfaces.
- Text contrast: 4.5:1 or higher everywhere.

SCREENS
Tower
- The render fills the viewport with object-fit cover. A gradient at the top and bottom keeps text readable.
- Header: logo left, links for Residences, Amenities, Location, a language switch, and one outlined Book a Visit button.
- An inline SVG sits over the render. Its viewBox equals the render's pixel size and it shares the same cover box, so regions stay aligned at every size.
- Hover or focus on a floor fills its polygon with the accent at 25% opacity and shows a tooltip: floor number in display type, unit names, available count.
- Phones get a floor picker as a bottom sheet with one row per floor. This is the primary control on touch screens.

Residence
- Cutaway render on the left at 60% width on desktop. Detail card on the right.
- Card content in this order: floor and status, layout name, three stats (bedrooms, baths, area in sqm), price in USD or "Price on request", two lines of description, room list, then two buttons: Book a Visit (filled accent) and WhatsApp (outlined).
- Room dots are 12 px circles with a slow pulse. Hovering a room name highlights its dot, and the reverse.
- On phones the render sits on top with pinch and pan. The card becomes a draggable bottom sheet.

Room
- Full-screen still. A bottom bar shows the room name and previous and next controls. A back link returns to the residence.
- Keep the two action buttons visible in the bottom bar.

Enquiry
- A side panel on desktop and a full-screen sheet on phones.
- Four fields: name, phone with country code, preferred date, unit (pre-filled). Show a WhatsApp button above the form on phones.
- Show inline validation and a clear success state with the unit name.

Residences list
- A table on desktop and cards on phones. Filters for bedrooms, floor range, price range, and status. Sold units show status and hide price.

MOTION
- Tower to residence: scale the tower image toward the selected floor for 900 ms with cubic-bezier(0.65, 0, 0.35, 1), then cross-fade to the cutaway over 400 ms.
- Room changes: fade through the ink colour, 250 ms out and 250 ms in.
- Tooltips and hovers: 150 ms.
- Preload the next image on hover or tap-down.
- With prefers-reduced-motion, replace every zoom with a 200 ms fade.

LANGUAGES
- Routes: /en and /ar with next-intl. Arabic uses dir="rtl".
- Use CSS logical properties only (ms, me, ps, pe, start, end). Mirror arrows and slide directions in Arabic.
- Keep numbers, prices, and unit codes left-to-right inside Arabic text.

RESPONSIVE AND ACCESSIBILITY
- Design portrait phone first. Test at 360, 390, 768, and 1440 px.
- Touch targets are 44 px or larger.
- Every floor, unit, and room is reachable by keyboard with a visible focus ring in the accent colour.
- SVG regions carry role="button" and an aria-label such as "Floor 7, 2 units available".

PERFORMANCE
- First load weighs 1.5 MB or less. Each transition loads 500 KB or less.
- Serve AVIF with a WebP fallback at 960, 1920, and 3840 px widths through next/image.
- Largest Contentful Paint stays under 2.5 s on a 3 Mbps throttle.

DATA
Read all content from one typed mock file: project, floors (number, polygon path), unit types (name, bedrooms, baths, area_sqm, description, rooms with dot coordinates), and units (code, floor, type, status, price_usd). Text fields hold en and ar values. A real API replaces this file later, so keep data access behind one module.

HOW TO WORK
1. First, write DESIGN.md with the tokens, a component list, and a text wireframe of each screen at phone and desktop sizes. Stop and wait for my approval.
2. Then build in this order: tokens and layout shell, Tower with SVG regions, Residence, Room, Enquiry, Residences list, Arabic.
3. After each screen, run the app, check it at 390 px and 1440 px in both languages, and fix what you find before you move on.
4. Commit after each screen with a clear message.
5. Ask me before you add any dependency beyond next, react, tailwindcss, motion, and next-intl.
