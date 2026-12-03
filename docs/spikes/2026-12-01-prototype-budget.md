# Check: prototype budget on a 3 Mbps throttle

- **Date:** 2026-12-03 (Plan 2, Task 10)
- **Site:** `https://compound-site.morning-firefly-503d.workers.dev`, Worker version `c64f5c8c-dafd-4a44-ae4f-08fb12022225`, deployed from branch `plan-2-viewer`
- **Tool:** `playwright-cli` (Chrome) running a Playwright script that opens a Chrome DevTools Protocol session on the page:
  - `Network.setCacheDisabled` on (the DevTools "Disable cache" box);
  - `Network.emulateNetworkConditions`: 3 Mbps down (375,000 B/s), 1.5 Mbps up, 100 ms added latency;
  - bytes are `encodedDataLength` from `Network.loadingFinished`, so they include headers and are what crossed the wire.
- **Devices:**
  - Phone: Playwright's "iPhone 14" profile in Chrome (390 × 664, device pixel ratio 3, touch). Taps go through the touch screen.
  - Desktop: 1440 × 900, ratio 1, mouse (hover, then click).
- **Window per step:** from the tap until the network has been quiet for 1.5 s. So a step also counts the prefetches the new screen starts.

## Budgets (frontend brief, PERFORMANCE)

| Check | Budget | Phone 390 | Desktop 1440 | Result |
|---|---|---|---|---|
| First load of the Compound page | ≤ 1.5 MB | 457 KB | 465 KB | Pass |
| Largest Contentful Paint | < 2.5 s | 1.70 s | 1.74 s | Pass (see the note on LCP) |
| Largest single transition | ≤ 500 KB | 33 KB | 42 KB | Pass |
| Blank frames during the walk | none | 0 | 0 | Pass |

### First load, by type (KB)

| | HTML | JS | CSS | Fonts | Images | RSC | Other | Total |
|---|---|---|---|---|---|---|---|---|
| Phone 390 | 7.5 | 240.2 | 9.2 | 175.4 | 10.2 | 11.2 | 3.2 | **456.8** |
| Desktop 1440 | 7.4 | 243.5 | 9.2 | 175.3 | 10.2 | 15.6 | 3.3 | **464.6** |

JavaScript and the three font families make up about 90% of the first load. The aerial placeholder is 10 KB.

### Each transition (KB)

| Step | Phone: total | Phone: still | Desktop: total | Desktop: still |
|---|---|---|---|---|
| Compound → Tower (building A) | 12.4 | `tower-a` w=1920 WebP, 9 KB | 42.1 | `tower-a` w=1920 WebP, 9 KB |
| Tower → Floor 7 | 21.4 | none (same still) | 9.2 | none (same still) |
| Floor 7 → Residence (A7A) | 33.2 | `cutaway-a1` w=1920 WebP, 7 KB | 28.7 | `cutaway-a1` w=960 AVIF, 3 KB |
| Residence → Room (Kitchen) | 20.0 | `room-a1-kitchen` w=1920 WebP, 8 KB | 30.4 | `room-a1-kitchen` w=1920 WebP, 8 KB |
| Room → Book a Visit panel | 0 | none | 0 | none |

The rest of each step is the RSC payload for the next route (3–25 KB), its JS chunks (0.5–8 KB) and prefetches.

### The walk

The flow completed on both devices: Compound → Tower → Floor 7 → Residence → Room → Book a Visit.
- After every level change, a script checked each animation frame for 15 s: the screen's large still was always loaded and decoded (`complete` with a `naturalWidth`). No frame showed the page without its still.
- From tap to the new URL, the phone took 0.8 s to the Tower, 0.9 s to Floor 7, 2.3 s to the Residence and 1.5 s to the Room. Each figure includes the 900 ms zoom or the 400 ms cross-fade, and the decode wait.
- The Book a Visit panel opened with all its fields and the WhatsApp link.
- Screenshots: `.superpowers/sdd/2026-12-01-viewer-prototype/shots/t10-throttled-390-*.png` and `t10-throttled-1440-*.png` (git-ignored working files).

## AVIF from `/_next/image`

Measured on the deployed Worker with `Accept: image/avif,image/webp,*/*`:

| Width | Content type | Bytes (aerial) |
|---|---|---|
| 960 | `image/avif` | 5,044 |
| 1920 | `image/webp` | 9,986 |
| 3840 | `image/webp` | 27,046 |

- OpenNext asks the Cloudflare Images binding for AVIF whenever the browser accepts it.
- Cloudflare encodes AVIF only up to 1,200 px on the longest side ("Image dimension, AVIF: 1,200 pixels" in its limits page). Above that it falls back to WebP. OpenNext's own image handler notes the same fallback.
- So the site serves AVIF at 960 and WebP at 1920 and 3840.
- Phones with a device pixel ratio of 2 (780 device px) get the 960 AVIF. A ratio-3 phone, like the one in this run, and every desktop full-screen still get the 1920 WebP.

This settles the Task 2 Step 7 fallback: the local preview's `200 image/avif` was for w=1920 under the local Images emulation, and the deployed Images service does not repeat it above 1,200 px.

**Open decision** (for the final review or Plan 5):
- Option 1: accept WebP above 1,200 px. The brief already names WebP as the fallback.
- Option 2: pre-encode the real renders to AVIF at 1920 and 3840 during content setup, and serve them as static files with a custom `next/image` loader.

## Caveats

- **Placeholders weigh far less than real renders.** The grey 3840 × 2160 placeholders compress to 3–27 KB. A real architectural render at 1920 px will be about 10–30 times heavier. Every number above is a floor, not a forecast.
- **Plan 5 repeats this check with real renders.** It uses the same script and settings, on the phone and desktop profiles.
- **LCP was text.** Chrome ignores low-entropy images for LCP, so the flat placeholders never qualified, and LCP was the `h1` project name. With real renders, the aerial will become the LCP element. That 1.7 s figure has to be re-measured then.
- **Desktop first-load quiet window.** On desktop, the network never stayed idle for 1.5 s within 90 s of the first load. The total above therefore counts every request that finished in those 90 s, so it is an upper bound.
- **One run per device.** The Worker served from Cloudflare's Beirut location. A real 3 Mbps mobile link adds jitter and loss that this emulation does not model.
