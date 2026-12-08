import { describe, expect, it } from "vitest";
import { pathBBox, pathToPoints, placeBeside, pointsToPath, polygonPath, scalePath } from "@/lib/geometry";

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

describe("outline read and write", () => {
  const size = { width: 3840, height: 2160 };
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  it("reads and writes an outline", () => {
    expect(pathToPoints("M 760 560 H 1480 V 1720 H 760 Z")).toEqual([{ x: 760, y: 560 }, { x: 1480, y: 560 }, { x: 1480, y: 1720 }, { x: 760, y: 1720 }]);
    expect(pointsToPath([{ x: 1.4, y: 2.6 }, { x: 10, y: 2 }, { x: 10, y: 20 }])).toBe("M 1 3 L 10 2 L 10 20 Z");
    expect(pathToPoints(pointsToPath(tri))).toEqual(tri);
  });
  it("an empty outline has no points", () => {
    expect(pathToPoints("")).toEqual([]);
    expect(pointsToPath([])).toBe("");
  });
  it("refuses a path command it cannot read", () => expect(() => pathToPoints("M 0 0 C 1 1 2 2 3 3")).toThrow());
  it("validates an outline against the image", () => {
    expect(polygonPath([], size)).toBe("");
    expect(polygonPath([{ x: 0, y: 0 }, { x: 3840, y: 0 }, { x: 3840, y: 2160 }], size)).toBe("M 0 0 L 3840 0 L 3840 2160 Z");
    for (const bad of [tri.slice(0, 2), [{ x: -1, y: 0 }, ...tri.slice(1)], [...tri.slice(0, 2), { x: 5, y: 2161 }],
      [{ x: NaN, y: 0 }, ...tri.slice(1)], Array(201).fill({ x: 1, y: 1 }), "M 0 0", null])
      expect(polygonPath(bad, size)).toBeNull();
  });
  it("scales an outline", () => expect(scalePath("M 100 200 L 300 200 L 300 400 Z", 2, 0.5)).toBe("M 200 100 L 600 100 L 600 200 Z"));
});
