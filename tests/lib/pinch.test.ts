import { describe, expect, it } from "vitest";
import { pinchScale } from "@/lib/pinch";

describe("pinchScale", () => {
  it("doubles when fingers spread twice as far", () => expect(pinchScale(100, 200, 1)).toBe(2));
  it("caps at the maximum", () => expect(pinchScale(100, 1000, 1)).toBe(3));
  it("never shrinks below the minimum", () => expect(pinchScale(200, 100, 1)).toBe(1));
  it("builds on the scale at gesture start", () => expect(pinchScale(100, 150, 2)).toBe(3));
});
