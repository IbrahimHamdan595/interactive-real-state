import type { BBox } from "./geometry";

type Size = { width: number; height: number };

const clamp = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v));

// The transform (origin at the box centre) that brings a region of a cover-fitted image to the
// middle of the box, filling 90% of it, between 1× and 4×. Near an edge the move stops before the
// image's edge enters the box: object-fit clips the cover crop to the box, so nothing is drawn past it.
export function zoomTransform(region: BBox, image: Size, box: Size): { scale: number; x: number; y: number } {
  const s = Math.max(box.width / image.width, box.height / image.height);
  // Cover crops both sides evenly, so the image centre sits on the box centre.
  const cx = (region.x + region.width / 2 - image.width / 2) * s;
  const cy = (region.y + region.height / 2 - image.height / 2) * s;
  const scale = Math.min(4, Math.max(1, Math.min(box.width / (region.width * s), box.height / (region.height * s)) * 0.9));
  return {
    scale,
    x: clamp(-cx * scale, (box.width * (scale - 1)) / 2),
    y: clamp(-cy * scale, (box.height * (scale - 1)) / 2),
  };
}

// Reduced motion drops the zoom and shortens the cross-fade (the CSS in globals.css holds the same fades).
export function transitionPlan(reducedMotion: boolean): { zoomMs: number; fadeMs: number; ease: [number, number, number, number] } {
  return { zoomMs: reducedMotion ? 0 : 900, fadeMs: reducedMotion ? 200 : 400, ease: [0.65, 0, 0.35, 1] };
}

// Waits for `work` to settle, calling `slow` once if that takes longer than `noticeMs` (the spinner), and gives up
// at `capMs`. Never rejects: a failed or stalled decode must not block navigation.
export async function settle(work: Promise<unknown>, noticeMs: number, slow: () => void, capMs = 8000): Promise<void> {
  const timer = setTimeout(slow, noticeMs);
  let cap: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([work, new Promise((resolve) => (cap = setTimeout(resolve, capMs)))]);
  } catch {
    // navigate anyway; next/image shows its own state for a broken still
  } finally {
    clearTimeout(timer);
    clearTimeout(cap);
  }
}
