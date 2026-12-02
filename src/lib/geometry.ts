export type BBox = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };

const GAP = 12;
const EDGE = 16;
const clamp = (v: number, max: number) => Math.min(Math.max(v, EDGE), max - EDGE);

// Puts a box of `size` next to `anchor` without covering it: on the side away from the nearest
// edge, or above/below when neither side fits, then kept inside `bounds`.
export function placeBeside(anchor: BBox, size: Size, bounds: Size): { x: number; y: number } {
  const before = anchor.x;
  const after = bounds.width - anchor.x - anchor.width;
  let x: number;
  let y: number;
  if (Math.max(before, after) >= size.width + GAP) {
    x = after >= before ? anchor.x + anchor.width + GAP : anchor.x - GAP - size.width;
    y = anchor.y + (anchor.height - size.height) / 2;
  } else {
    const below = bounds.height - anchor.y - anchor.height;
    x = anchor.x + (anchor.width - size.width) / 2;
    y = below >= anchor.y ? anchor.y + anchor.height + GAP : anchor.y - GAP - size.height;
  }
  return { x: clamp(x, bounds.width - size.width), y: clamp(y, bounds.height - size.height) };
}

// Bounding box of a path made only of absolute M, L, H, V, Z commands.
export function pathBBox(d: string): BBox {
  const xs: number[] = [];
  const ys: number[] = [];
  let cx = 0;
  let cy = 0;
  for (const [, cmd, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === "M" || cmd === "L") [cx, cy] = n;
    else if (cmd === "H") cx = n[0];
    else if (cmd === "V") cy = n[0];
    else if (cmd !== "Z") throw new Error(`Unsupported path command: ${cmd}`);
    if (cmd !== "Z") {
      xs.push(cx);
      ys.push(cy);
    }
  }
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
