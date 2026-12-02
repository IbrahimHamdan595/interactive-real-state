// Snap a released sheet to the point nearest where a flick would carry it (0.2 s of momentum).
export function nearestSnap(offset: number, velocity: number, snaps: number[]): number {
  const target = offset + velocity * 0.2;
  return snaps.reduce((best, s) => (Math.abs(s - target) < Math.abs(best - target) ? s : best));
}
