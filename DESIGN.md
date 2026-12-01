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

<!-- impeccable:design-map -->
Name: Compound Sales Site
Colors: ink #0E1420, surface #151C2B, line #2A3347, text #F4F1EA, muted #9AA3B2, accent #C8A46A, status-available #4CAF7A, status-reserved #D9A441, status-sold #8A8F99
Fonts: Cormorant Garamond (display-xl, display-lg, display-md); Inter (lead, body, small, label); IBM Plex Sans Arabic (arabic)
Spacing: 1 4px, 2 8px, 3 12px, 4 16px, 5 24px, 6 32px, 7 48px, 8 72px
Radius: sm 2px
Elevation:
- Flat.
- Depth comes from the stack: render → scrim → surface.
- Overlays dim the page with ink at 60%.
- No backdrop blur: it costs too much on mid-range Android.
Don't:
- No drop shadows, glows, glassmorphism, backdrop blur or gradients other than scrims.
- No second accent colour, and no coloured status text standing alone.
- No uppercase or letter spacing in Arabic.
- No `left` or `right` in CSS.
- No layout, logo or composition copied from an existing real estate site.
- No invented content: prices, delivery dates, testimonials, sales counts.
- No 3D library, WebGL, or scroll-scrubbed image sequences.
Do:
- Let the render fill the screen.
- Keep one accent, one primary button per view and one serif moment per view.
- Pair every status colour with its word.
- Use logical properties and mirror directional icons in Arabic.
- Keep numbers, codes and dates left to right inside Arabic.
- Show "Price on request" on every unit.
- Give every building, floor, unit and room a keyboard path and an aria-label.
Map: docs/frontend-brief.md
Map: docs/superpowers/specs/2026-12-01-compound-sales-site-design.md
Full: .impeccable/design-full.md (read a section when you need its detail)
