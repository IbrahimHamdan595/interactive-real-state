import { polygonPath, type Point } from "@/lib/geometry";

type Size = { width: number; height: number };

// What the hotspot editor sends: one outline (polygons) or one dot (dots) per id, in image pixels.
export type Shape = { id: string; points: Point[] };

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

// A pointer position over the image's box, in the image's pixels.
export function toImagePoint(client: Point, box: { left: number; top: number; width: number; height: number }, size: Size): Point {
  return {
    x: clamp(Math.round(((client.x - box.left) / box.width) * size.width), size.width),
    y: clamp(Math.round(((client.y - box.top) / box.height) * size.height), size.height),
  };
}

// Untrusted shapes from the client: a list with every id exactly once, so a save can never drop a shape it left out.
function shapesOf(input: unknown, ids: Set<string>): { id: string; points: unknown }[] | null {
  if (!Array.isArray(input)) return null;
  const seen = new Set<string>();
  for (const s of input) {
    const id = (s ?? {}).id;
    if (typeof id !== "string" || !ids.has(id) || seen.has(id)) return null;
    seen.add(id);
  }
  return seen.size === ids.size ? input : null;
}

export function parseOutlines(input: unknown, ids: Set<string>, size: Size): { id: string; d: string }[] | null {
  const shapes = shapesOf(input, ids);
  if (!shapes) return null;
  const out = shapes.map((s) => ({ id: s.id, d: polygonPath(s.points, size) }));
  return out.every((o): o is { id: string; d: string } => o.d !== null) ? out : null;
}

export function parseDots(input: unknown, ids: Set<string>, size: Size): { id: string; x: number; y: number }[] | null {
  const shapes = shapesOf(input, ids);
  if (!shapes) return null;
  const out = [];
  for (const s of shapes) {
    const [p, ...rest] = Array.isArray(s.points) ? s.points : [];
    const { x, y } = (p ?? {}) as Partial<Point>;
    if (rest.length || typeof x !== "number" || typeof y !== "number" || !(x >= 0 && x <= size.width && y >= 0 && y <= size.height)) return null;
    out.push({ id: s.id, x: Math.round(x), y: Math.round(y) });
  }
  return out;
}

// The editor remounts when this changes: a new render, or a shape added or removed (order and labels don't count).
export const editorKey = (render: { src: string }, shapes: { id: string }[]) => `${render.src}|${shapes.map((s) => s.id).sort().join(",")}`;
