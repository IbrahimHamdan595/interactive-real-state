import { describe, expect, it } from "vitest";
import { pathBBox, placeBeside } from "@/lib/geometry";

describe("placeBeside", () => {
  const size = { width: 200, height: 100 };
  const bounds = { width: 1440, height: 900 };
  it("sits after a region near the start edge, centred on it", () =>
    expect(placeBeside({ x: 100, y: 300, width: 200, height: 400 }, size, bounds)).toEqual({ x: 312, y: 450 }));
  it("flips before a region near the end edge", () =>
    expect(placeBeside({ x: 1100, y: 300, width: 200, height: 400 }, size, bounds)).toEqual({ x: 888, y: 450 }));
  it("goes below a region too wide for either side", () =>
    expect(placeBeside({ x: 100, y: 200, width: 1240, height: 100 }, size, bounds)).toEqual({ x: 620, y: 312 }));
  it("stays inside the bounds", () =>
    expect(placeBeside({ x: 100, y: 0, width: 200, height: 40 }, size, bounds)).toEqual({ x: 312, y: 16 }));
});

describe("pathBBox", () => {
  it("measures an absolute rectangle path", () => {
    expect(pathBBox("M 10 20 H 30 V 40 H 10 Z")).toEqual({ x: 10, y: 20, width: 20, height: 20 });
  });
  it("measures a polygon with L commands", () => {
    expect(pathBBox("M 0 0 L 100 50 L 40 120 Z")).toEqual({ x: 0, y: 0, width: 100, height: 120 });
  });
  it("rejects relative commands", () => {
    expect(() => pathBBox("m 0 0 h 10")).toThrow("Unsupported path command: m");
  });
});
