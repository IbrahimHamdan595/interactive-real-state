import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";
import { pathBBox, type BBox } from "@/lib/geometry";

const inside = (b: BBox, w: number, h: number) =>
  b.x >= 0 && b.y >= 0 && b.x + b.width <= w && b.y + b.height <= h;

function collect(node: unknown, found: { en: string; ar: string }[] = []) {
  if (Array.isArray(node)) node.forEach((n) => collect(n, found));
  else if (node && typeof node === "object") {
    if ("en" in node && "ar" in node) found.push(node as { en: string; ar: string });
    else Object.values(node).forEach((n) => collect(n, found));
  }
  return found;
}

function renders() {
  const out = [project.aerial];
  for (const b of buildings) if (b.tower) out.push(b.tower);
  for (const t of unitTypes) out.push(t.cutaway, ...t.rooms.map((r) => r.image));
  return out;
}

describe("mock integrity", () => {
  it("links every unit to an existing building, floor and own-building type", () => {
    for (const u of units) {
      const b = buildings.find((x) => x.slug === u.building);
      expect(b, u.code).toBeDefined();
      expect(b!.floors.some((f) => f.number === u.floor), u.code).toBe(true);
      expect(unitTypes.find((t) => t.slug === u.type)?.building, u.code).toBe(u.building);
    }
  });
  it("has unique unit codes", () => {
    expect(new Set(units.map((u) => u.code)).size).toBe(units.length);
  });
  it("has non-empty en and ar in every L10n", () => {
    const all = collect({ project, buildings, unitTypes });
    expect(all.length).toBeGreaterThan(0);
    for (const l of all) {
      expect(l.en.trim()).not.toBe("");
      expect(l.ar.trim()).not.toBe("");
    }
  });
  it("keeps hotspot geometry inside its render", () => {
    for (const p of project.buildingPaths) expect(inside(pathBBox(p.d), project.aerial.width, project.aerial.height), p.building).toBe(true);
    for (const b of buildings) for (const f of b.floors) expect(inside(pathBBox(f.d), b.tower!.width, b.tower!.height), `${b.slug}${f.number}`).toBe(true);
    for (const t of unitTypes) for (const r of t.rooms) expect(inside({ x: r.dotX, y: r.dotY, width: 0, height: 0 }, t.cutaway.width, t.cutaway.height), `${t.slug}/${r.slug}`).toBe(true);
  });
  it("has every Render.src under public/", () => {
    for (const r of renders()) expect(existsSync(join(process.cwd(), "public", r.src)), r.src).toBe(true);
  });
  it("gives building c no units", () => {
    expect(units.some((u) => u.building === "c")).toBe(false);
  });
});
