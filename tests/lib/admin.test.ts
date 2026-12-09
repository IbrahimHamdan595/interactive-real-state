import { expect, it } from "vitest";
import { buildings } from "@/data/mock";
import { parseAdminFilters, parseStatusUpdate } from "@/lib/admin";

const known = new Set(["A7A", "B3B"]);
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
it("accepts a known code and status", () => expect(parseStatusUpdate(fd({ code: "A7A", status: "reserved" }), known)).toEqual({ ok: true, code: "A7A", status: "reserved" }));
it("rejects an unknown code", () => expect(parseStatusUpdate(fd({ code: "Z9Z", status: "sold" }), known)).toEqual({ ok: false }));
it("rejects an unknown status", () => expect(parseStatusUpdate(fd({ code: "A7A", status: "free" }), known)).toEqual({ ok: false }));
it("rejects a missing field", () => expect(parseStatusUpdate(fd({ code: "A7A" }), known)).toEqual({ ok: false }));

it("keeps a known building and one of its floors", () => expect(parseAdminFilters({ building: "a", floor: "7" }, buildings)).toEqual({ building: "a", floor: 7 }));
it("accepts an unpublished building", () => expect(parseAdminFilters({ building: "c" }, buildings)).toEqual({ building: "c" }));
it("drops what it doesn't know", () => {
  expect(parseAdminFilters({ building: "zzz", floor: "1" }, buildings)).toEqual({});
  expect(parseAdminFilters({ floor: "7" }, buildings)).toEqual({});
  expect(parseAdminFilters({ building: "b", floor: "8" }, buildings)).toEqual({ building: "b" });
});

it("filters by a basement floor", () => {
  const withBasement = buildings.map((b) => (b.slug === "a" ? { ...b, floors: [...b.floors, { number: -1, d: "" }] } : b));
  expect(parseAdminFilters({ building: "a", floor: "-1" }, withBasement)).toEqual({ building: "a", floor: -1 });
});
