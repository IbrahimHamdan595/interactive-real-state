import { describe, expect, it } from "vitest";
import { pathBBox } from "@/lib/geometry";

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
