// How far the open sheet sits above peek. null for a hidden sheet (display: none measures 0),
// so crossing into the desktop layout never overwrites the open offset.
export function sheetTravel(height: number, peek: number): number | null {
  return height > 0 ? height - peek : null;
}

// Snap a released sheet to the point nearest where a flick would carry it (0.2 s of momentum).
export function nearestSnap(offset: number, velocity: number, snaps: number[]): number {
  const target = offset + velocity * 0.2;
  return snaps.reduce((best, s) => (Math.abs(s - target) < Math.abs(best - target) ? s : best));
}
