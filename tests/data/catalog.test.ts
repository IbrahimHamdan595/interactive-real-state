import { describe, expect, it } from "vitest";
import { buildingIn, floorSummariesIn, listUnitsIn, unitForResidenceIn, unitTypeIn } from "@/data/catalog";
import { buildings, project, unitTypes, units } from "@/data/mock";
import type { Catalog } from "@/data/types";

const mock: Catalog = { project, buildings, unitTypes, units };

describe("catalog accessors", () => {
  it("returns undefined for an unknown building", () => expect(buildingIn(mock, "zzz")).toBeUndefined());
  it("hides another building's type", () => expect(unitTypeIn(mock, "a", "b1")).toBeUndefined());
  it("hides types of an unpublished building", () => expect(unitTypeIn(mock, "c", "a1")).toBeUndefined());
  it("lists floors top first with counts", () => {
    const floors = floorSummariesIn(mock, "a");
    expect(floors.map((f) => f.floor.number)).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    for (const f of floors) expect(f.available).toBe(f.units.filter((u) => u.status === "available").length);
  });
  it("filters by status", () => {
    const rows = listUnitsIn(mock, { status: "sold" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.status === "sold")).toBe(true);
  });
  it("filters by building, bedrooms and an inclusive floor range", () => {
    const rows = listUnitsIn(mock, { building: "b", bedrooms: 3, floorMin: 2, floorMax: 4 });
    expect(rows.every((r) => r.building === "b" && r.bedrooms === 3 && r.floor >= 2 && r.floor <= 4)).toBe(true);
    expect(rows.map((r) => r.floor)).toEqual([4, 3, 2]);
  });
  it("never lists unpublished buildings", () => expect(listUnitsIn(mock, {}).some((r) => r.building === "c")).toBe(false));
  it("lists units of an unpublished building only when asked", () => {
    const c: Catalog = {
      ...mock,
      unitTypes: [{ ...unitTypes[0], building: "c", slug: "x" }],
      units: [{ code: "C1A", building: "c", floor: 1, type: "x", status: "available" }],
    };
    expect(listUnitsIn(c, {})).toEqual([]);
    expect(listUnitsIn(c, {}, true).map((r) => r.code)).toEqual(["C1A"]);
  });
  it("floor summaries skip a unit whose type is missing", () => {
    const c: Catalog = { ...mock, units: [{ code: "A1Z", building: "a", floor: 1, type: "gone", status: "available" }] };
    const floors = floorSummariesIn(c, "a");
    expect(floors.length).toBeGreaterThan(0);
    expect(floors.every((f) => f.units.length === 0)).toBe(true);
  });
  it("floor summaries skip floors with no outline yet", () => {
    const a = mock.buildings.find((b) => b.slug === "a")!;
    const undrawn = { number: 99, d: "" };
    const c: Catalog = { ...mock, buildings: mock.buildings.map((b) => (b === a ? { ...a, floors: [...a.floors, undrawn] } : b)) };
    const numbers = floorSummariesIn(c, "a").map((f) => f.floor.number);
    expect(numbers).toEqual(floorSummariesIn(mock, "a").map((f) => f.floor.number));
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers).not.toContain(99);
  });
  it("resolves a unit's type within its own building when slugs repeat", () => {
    const t = (building: string, bedrooms: number) => ({ ...unitTypes[0], building, slug: "x", bedrooms });
    const c: Catalog = {
      ...mock,
      unitTypes: [t("a", 1), t("b", 2)],
      units: [
        { code: "A1", building: "a", floor: 1, type: "x", status: "available" },
        { code: "B1", building: "b", floor: 1, type: "x", status: "available" },
      ],
    };
    expect(listUnitsIn(c, {}).map((r) => [r.code, r.bedrooms])).toEqual([["A1", 1], ["B1", 2]]);
  });
  it("matches a unit only to its own residence", () => {
    expect(unitForResidenceIn(mock, "a", "a1", "A7A")).toMatchObject({ code: "A7A" });
    expect(unitForResidenceIn(mock, "a", "a2", "A7A")).toBeUndefined();
  });
});
