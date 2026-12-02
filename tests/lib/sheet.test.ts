import { describe, expect, it } from "vitest";
import { nearestSnap, sheetTravel } from "@/lib/sheet";

describe("sheetTravel", () => {
  it("measures how far the open sheet sits above peek", () => expect(sheetTravel(591, 120)).toBe(471));
  it("ignores a hidden sheet's 0-height measurement", () => expect(sheetTravel(0, 120)).toBeNull());
});

describe("nearestSnap", () => {
  it("stays closed when released near the bottom", () => expect(nearestSnap(10, 0, [0, -300, -600])).toBe(0));
  it("snaps to the closest point", () => expect(nearestSnap(-280, 0, [0, -300, -600])).toBe(-300));
  it("follows a fast flick upward", () => expect(nearestSnap(-100, -800, [0, -300, -600])).toBe(-300));
  it("follows a fast flick downward", () => expect(nearestSnap(-500, 900, [0, -300, -600])).toBe(-300));
});
