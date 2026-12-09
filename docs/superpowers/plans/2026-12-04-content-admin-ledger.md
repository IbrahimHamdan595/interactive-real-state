# Plan 4 ledger: carried items

Plan 4 (content admin) is complete on `plan-4-content` (`211eb64..11e37a0`). A final-review fix wave (floor remove confirm, negative floor filter, drawn-floor tooltip count, unpublished buildings off the wire, hotspot drag state, media-actions role test) is included.
- Every task review ended clean. The security review (Task 10, Step 1) found no Critical or High issue. Its Medium and Low findings, and one Info finding (I2) and one worth-checking item (W6), were fixed with tests first.
- The live checks found one bug: the admin image slot thumbnail called `/media` without `?w=`, so it broke after every upload. It was fixed through the media loader with a test first (`6144bdc`).
- Deployed on 2026-12-09 (version `b2d6dffa`, placement `remote-FRA`).
- Exit test result: passed on the deployed Worker on 2026-12-09. Each change was visible on the first load after the save:
  - **Aerial upload:** 4.0 s from pick to saved, and `/en` served the new `/media` URLs 0.6 s later.
  - **Floor 7 outline:** 1.8 s to save, visible 1.2 s later. The floor still opened.
  - **Living-room dot and Arabic name:** 1.0 s and 3.6 s to save, both visible on the Arabic page 2.4 s later.
  - **Refused upload:** a text file named `.jpg` was refused and its object deleted.
  - Every test edit was moved back exactly.
- Security scan: a ZAP baseline ran on the deployed Worker on 2026-12-09 and found no High or Critical alert, and nothing in Plan 4 code.
  - The Medium CSP alerts and the Low HSTS and static-asset `nosniff` alerts are the Plan 6 security-header items carried from Plan 3.
  - The Medium "Absence of Anti-CSRF Tokens" alert is ZAP's form heuristic on `/visit`. That form posts through a server action, which Next guards by checking Origin against Host, and Plan 5 adds Turnstile.

The items below were carried forward from the task reviews, the security review and the live checks.

## Verified live (2026-12-09)
- **R2 checksum enforcement (W2).** A presigned `PUT` with the matching body returned 200, and one with another body returned 400. R2 enforces the signed `x-amz-checksum-sha256`.
- **No public access on the R2 bucket (W4).** `compound-site-media` has r2.dev access off and no custom domain.
- **Negative checks without a cookie.** Every admin page, `?_rsc=` request, `RSC: 1` request, `/admin/buildings.rsc`, `/api/admin/health/db` and forged `X-Forwarded-Host` got the Access redirect. `/media` gave 404 for `w=500` and for another prefix.
- **Dev bypass.** `/admin` returned 200 on the local preview, and 404 there with a `cf-ray` header.
- **Rejected uploads leave nothing behind.**
  - A 1,000 px image and a text file named `.jpg` were refused and their R2 objects deleted.
  - A 1,920 px aerial rescaled the outlines by exactly half, and the 3,840 px one restored them exactly.

## For the user (Cloudflare dashboard)
- **Access destinations, still open from Plan 3.** `/admin.rsc` returns 200 without a cookie. It holds no admin data: Next routes it to the visitor not-found page as a locale named `admin.rsc`, with the same public payload as `/foo`. Changing the destinations to `admin*` and `api/admin*` closes it.

## Plan 6 (content and launch)
- **Edge cache for `/media`** (Workers Caching or the Cache API) once the custom domain is live. The Cache API has no effect on workers.dev, so today every anonymous hit is a transform and an R2 read.
  - Images billing is per unique transformation per calendar month (format and quality don't count), so the width allowlist bounds it to 3 per key per month. Repeat hits cost a Worker request and an R2 Class B read.
- **Cache key on `(key, width, chosen format)`**, not the request URL. `?w=` accepts many spellings of one width (`0x3c0`, `960.0`), and extra parameters are ignored. Optionally accept only `960`, `1920` or `3840`.
- **Media quality setting.** Tune it against real renders (it is 75 today).
- **Open Graph image at 1,200 px wide** (spec §8).
- **Import script** for buildings, unit types and units from the signed unit list. Staff cannot create these.
- **R2 CORS:** add the custom-domain origin to the bucket's CORS rule before uploads move there.
- **Split dev and live data.** The deployed Worker uses `MONGODB_DB=compound-dev`, and `MEDIA`, `IMAGES` and `MEDIA_PREFIX` are shared, so a local session on the dev bypass writes what the live site serves.
- **Unconfirmed uploads.** `/media` serves an object that was uploaded but never confirmed, and nothing deletes it. The presigned `PUT` doesn't pin the size either. Fix with a check on the `media` row after the edge cache, or an `incoming/` prefix plus a cleanup job.

## Later (no plan yet)
- **Lost updates.** `assignImage`, `updateRoomDots`, `updateBuilding` and `insertRoom` read a whole document or array and write it back, with no version check. Two editors at once can lose an edit.
- **Zero owners.** Two owners demoting each other at the same moment can leave none. Recovery is `scripts/add-staff.ts`.
- **Publish guard.** It runs only in `saveBuilding`. `removeFloor` or clearing outlines can leave a published building with no drawn floor, and the next name edit then fails with publish-incomplete.
- **Upload checks.**
  - `confirmUpload` doesn't compare the image's real format with the stored content type (a PNG named `.jpg` passes).
  - `mediaFormat` treats `image/avif;q=0` as accepting AVIF.
  - `serveMedia` can send an empty `content-type`.
- **Upload client.**
  - `ImageSlot` has no catch on a rejected assign and no "Saving…" state.
  - `useUpload` has no `onabort` or `ontimeout`, so its promise can hang.
  - `AddRoomForm` uploads before the server can refuse `room-exists`, which leaves an orphan `media` row.
- **Hotspot editor.**
  - Keyboard users can't add points (click on the SVG only).
  - The point that "Delete point" removes has no marker.
  - A stale "failed" alert stays after further edits.
  - `toImagePoint` gives NaN for a zero-size box.
- **Admin forms.**
  - React resets a form after every form action, so any failed save (e.g. publish-incomplete, a transient "Not saved") reverts what the editor typed in BuildingForm, UnitTypeForm, RoomList, FloorList and AddStaffForm. Fix by returning the submitted values in FormState and seeding the inputs from them.
  - "Saved" stays after another role is chosen, and stays while the next save of the same section runs, so a slow save looks finished. The "Balcony added" note stays after that room is removed (seen live).
  - The removed-row checklist on the Users screen vanishes on the next revalidate.
  - Status lines mounted with text already in them may not be announced, and focus drops to the body after confirming a removal.
  - The units table loses keyboard focus after a save on Enter (`disabled={pending}`).
- **Input limits.**
  - `TEXT_MAX` counts UTF-16 units.
  - `pathToPoints` accepts malformed stored paths (`M 1`, bare `H`).
  - The staff email check accepts zero-width characters and has no length cap (owner only).
- **Room still:** a still whose shape changed still shows "Check the outlines".
- **Logging.**
  - Identity errors other than `AccessDenied` (a failed JWKS fetch, for example) are not logged.
  - `devBypassEmail` should take `viaEdge` as a required argument.
  - The `add-staff` test relies on connection-refused timing, and its `\w+$` matches any error name.
- **Tests to add:**
  - `MEDIA.get` returning null after `head` (missing, no delete);
  - `useUpload` (checksum encoding, failure paths);
  - `canPublish` with `floors: []`;
  - `insertRoom` when the slug is already in `doc.rooms`;
  - hotspot editor reopening below 3 points;
  - `scalePath("")`, commas and repeated `Z`.

## Watch
- **Stale admin page after a save (local preview, once).** One save's `router.refresh()` hadn't updated the admin page in about 12 s (a reload was right). Never seen deployed.
  - Recipe: leave an admin page open for more than 60 s, save, fetch the site at once, repeat about 10 times.
  - Suspected path: an action's validation read triggers `unstable_cache` background revalidation in the same `Promise.all` as the tag write. If confirmed, validate actions with an uncached `loadCatalog()` read.

## Accepted as-is
- **Old R2 objects are never deleted** when an image is replaced (decision of 2026-12-04).
- **Outline and dot saves must be complete** (ruling R10). A stale tab is refused instead of wiping data.
- **`confirmUpload` can delete a key** that a concurrent request confirms in the narrow gap between its re-read and the delete. The key is content-addressed, so the next upload recreates it.
- **`addRoom` with an invalid name** returns the unit-type copy. The plan is silent on it; room-name errors reuse that copy (it mentions bedrooms, baths and area) and are barely reachable because of `required` and `maxLength`.
- **The dev bypass refuses edge requests** (any request with `cf-ray`). It works only on local `wrangler` and `next dev`.
- **After a layout failure**, `/admin` shows the global error page rendered on the client (Next behaviour).

## Triaged out
14 minors dropped: cosmetic or style (indentation, a comment naming a missing script, the double `getCatalog()` call, `revalidatePath` against `refresh()`, an unreachable sparse-array case), already resolved in a later task, or report-only text.
