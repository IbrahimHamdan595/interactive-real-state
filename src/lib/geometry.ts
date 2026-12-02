export type BBox = { x: number; y: number; width: number; height: number };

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
