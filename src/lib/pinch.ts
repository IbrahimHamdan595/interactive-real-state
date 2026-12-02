// The scale a pinch reaches: the finger spread's ratio applied to the scale at gesture start, clamped.
export function pinchScale(startDistance: number, distance: number, startScale: number, min = 1, max = 3): number {
  return Math.min(max, Math.max(min, startScale * (distance / startDistance)));
}
