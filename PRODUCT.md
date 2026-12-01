# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: apartment buyers for one compound in Lebanon.** They include Lebanese abroad (English first, browsing from Instagram or TikTok links) and local buyers (Arabic). They browse on a phone, often over a slow link, and decide whether an apartment is worth a WhatsApp chat or a visit.
- **Secondary: the developer's sales staff,** who keep availability current and answer leads (admin panel, a separate surface).

## Product Purpose

A sales site for one compound of several buildings. A visitor moves from an aerial view of the compound to a building, a floor, an apartment layout and its rooms, and every step offers a WhatsApp chat or a booked visit. Success means the visit ends in a conversation:
- an enquiry reaches the sales team within 1 minute;
- availability on the site is always true.

## Positioning

Pre-rendered stills joined by camera-like transitions give a 3D feel that works on a mid-range phone over 3 Mbps, with no 3D in the browser. The site is built as a reusable engine: the next developer's compound needs new renders and data, not new code.

## Operating Context

- **Connection:** design for a 3 Mbps link. First load 1.5 MB or less, 500 KB or less per transition.
- **Contact channel:** WhatsApp is the default.
- **Pricing:** buyers pay in cash US dollars, and prices are shown "on request".
- **Units:** area is shown in square metres.
- **Visits:** the compound is finished, so on-site visits are possible. Buyers abroad can ask for a video-call visit instead.
- **Hosting:** the site is hosted outside Lebanon on Cloudflare.

## Capabilities and Constraints

- **Stack:** Next.js App Router on Cloudflare Workers (OpenNext), MongoDB Atlas, next-intl (`/en`, `/ar` right to left), Tailwind CSS, Motion. No WebGL or 3D library.
- **Content:**
  - prices on request on every unit, with no price filter;
  - apartments only;
  - each building has its own layouts;
  - all pictures are 3D renders, with grey placeholders until they arrive.
- **Visit form:** name, phone with country code, preferred date, and visit type (on-site or video call). The unit shows as fixed text.
- **Interface text:** two flat files, `messages/en.json` and `messages/ar.json`, translated by Claude.
- **Specs:** product and engineering design in `docs/superpowers/specs/2026-12-01-compound-sales-site-design.md`. The frontend brief in `docs/frontend-brief.md` is binding; see §5.8 of the design for how the two were reconciled.

## Brand Commitments

- The visual direction is pinned by the user's frontend brief (`docs/frontend-brief.md`): calm, dark and architectural. The renders carry the colour.
- The layout, logo placeholder and type pairing are original. Do not copy any existing real estate site.
- The developer's own name, logo and brand assets have not been received yet, so a logo placeholder stands in.

## Evidence on Hand

- **None yet:** no renders, no real unit list, no photos, no testimonials, no press.
- **Do not invent:** any of these, or delivery dates, prices or sales figures.
- **Placeholders:** grey 3840×2160 images with the state name printed on them.

## Product Principles

1. Every screen leads to a conversation: WhatsApp or Book a Visit is never more than one tap away.
2. The renders carry the experience. The interface stays quiet, thin and out of the way.
3. Slow phone first: if it stalls on 3 Mbps, it is broken.
4. Arabic is a first-class language, not a translation pass.
5. Availability is the truth. A sold unit never looks available.

## Accessibility & Inclusion

- **Contrast:** text contrast is 4.5:1 or higher everywhere.
- **Touch:** touch targets are 44 px or larger.
- **Keyboard:** every building, floor, unit and room is reachable by keyboard, with a visible accent focus ring. SVG regions carry `role="button"` and a descriptive `aria-label`.
- **Reduced motion:** `prefers-reduced-motion` replaces zooms with fades.
- **Status:** status is never shown by colour alone.
