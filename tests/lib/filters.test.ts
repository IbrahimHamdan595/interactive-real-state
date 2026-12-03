import { describe, expect, it } from "vitest";
import { parseFilters } from "@/lib/filters";

const known = ["a", "b"];
describe("parseFilters", () => {
  it("parses valid filters", () =>
    expect(parseFilters({ building: "a", bedrooms: "3", floorMin: "2", floorMax: "5", status: "sold" }, known)).toEqual({
      building: "a",
      bedrooms: 3,
      floorMin: 2,
      floorMax: 5,
      status: "sold",
    }));
  it("drops junk", () => expect(parseFilters({ building: "zzz", bedrooms: "x", status: "cheap" }, known)).toEqual({}));
  it("swaps a reversed floor range", () => expect(parseFilters({ floorMin: "6", floorMax: "2" }, known)).toEqual({ floorMin: 2, floorMax: 6 }));
  it("uses the first value of a repeated param", () => expect(parseFilters({ status: ["sold", "available"] }, known)).toEqual({ status: "sold" }));
  it("rejects out-of-range and non-integer numbers", () =>
    expect(parseFilters({ bedrooms: "10", floorMin: "0", floorMax: "2.5" }, known)).toEqual({}));
});
