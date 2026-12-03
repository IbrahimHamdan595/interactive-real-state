type Point = { x: number; y: number };

// The scale a pinch reaches: the finger spread's ratio applied to the scale at gesture start, clamped.
export function pinchScale(startDistance: number, distance: number, startScale: number, min = 1, max = 3): number {
  return Math.min(max, Math.max(min, startScale * (distance / startDistance)));
}

// Double tap, the one-finger alternative to a pinch (WCAG 2.5.1): from 1× it zooms to 2× about the tapped
// point (its offset from the frame's centre; the box sits centred at 1×), from any zoom it resets.
// `room(s)` is how far the box may move each way at scale s before an edge comes inside the frame.
export function doubleTapZoom(scale: number, tap: Point, room: (s: number) => Point, zoom = 2) {
  if (scale > 1) return { scale: 1, x: 0, y: 0 };
  const r = room(zoom);
  const clamp = (v: number, max: number) => Math.min(max, Math.max(-max, v));
  return { scale: zoom, x: clamp(tap.x * (1 - zoom), r.x), y: clamp(tap.y * (1 - zoom), r.y) };
}

// A press with its time (ms) and position (px).
export type Press = Point & { t: number };

// The second press of a double tap: within 300 ms and 40 px of the last tap. `prev` is a tap only if the finger
// lifted without panning, so quick re-grabs while panning a zoomed cutaway never toggle the zoom.
export function isDoubleTap(prev: Press | null, next: Press): boolean {
  return !!prev && next.t - prev.t < 300 && Math.hypot(next.x - prev.x, next.y - prev.y) < 40;
}
