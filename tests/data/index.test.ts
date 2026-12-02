import { describe, expect, it } from "vitest";
import { getBuilding, getUnitType, listFloorSummaries, listUnits, unitForResidence } from "@/data";

describe("data accessors", () => {
  it("returns undefined for an unknown building", async () => expect(await getBuilding("zzz")).toBeUndefined());
  it("hides another building's type", async () => expect(await getUnitType("a", "b1")).toBeUndefined());
  it("hides types of an unpublished building", async () => expect(await getUnitType("c", "a1")).toBeUndefined());
  it("lists floors top first with counts", async () => {
    const floors = await listFloorSummaries("a");
    expect(floors.map((f) => f.floor.number)).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    for (const f of floors) expect(f.available).toBe(f.units.filter((u) => u.status === "available").length);
  });
  it("filters by status", async () => {
    const rows = await listUnits({ status: "sold" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.status === "sold")).toBe(true);
  });
  it("filters by building, bedrooms and an inclusive floor range", async () => {
    const rows = await listUnits({ building: "b", bedrooms: 3, floorMin: 2, floorMax: 4 });
    expect(rows.every((r) => r.building === "b" && r.bedrooms === 3 && r.floor >= 2 && r.floor <= 4)).toBe(true);
    expect(rows.map((r) => r.floor)).toEqual([4, 3, 2]);
  });
  it("never lists unpublished buildings", async () => expect((await listUnits({})).some((r) => r.building === "c")).toBe(false));
  it("matches a unit only to its own residence", async () => {
    expect(await unitForResidence("a", "a1", "A7A")).toMatchObject({ code: "A7A" });
    expect(await unitForResidence("a", "a2", "A7A")).toBeUndefined();
  });
});
