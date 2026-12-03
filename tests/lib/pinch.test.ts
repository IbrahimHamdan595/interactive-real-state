import { describe, expect, it } from "vitest";
import { doubleTapZoom, pinchScale } from "@/lib/pinch";

describe("pinchScale", () => {
  it("doubles when fingers spread twice as far", () => expect(pinchScale(100, 200, 1)).toBe(2));
  it("caps at the maximum", () => expect(pinchScale(100, 1000, 1)).toBe(3));
  it("never shrinks below the minimum", () => expect(pinchScale(200, 100, 1)).toBe(1));
  it("builds on the scale at gesture start", () => expect(pinchScale(100, 150, 2)).toBe(3));
});

describe("doubleTapZoom", () => {
  // A 400×200 box in a 400×300 frame: at 2× it may move 200 px sideways and 50 px up or down.
  const room = (s: number) => ({ x: Math.max(0, (400 * s - 400) / 2), y: Math.max(0, (200 * s - 300) / 2) });

  it("zooms to 2× keeping the tapped point under the finger", () =>
    expect(doubleTapZoom(1, { x: 80, y: -20 }, room)).toEqual({ scale: 2, x: -80, y: 20 }));
  it("holds the box's edges outside the frame", () =>
    expect(doubleTapZoom(1, { x: -190, y: 120 }, room)).toEqual({ scale: 2, x: 190, y: -50 }));
  it("resets from any zoom back to 1×", () => expect(doubleTapZoom(2.5, { x: 80, y: -20 }, room)).toEqual({ scale: 1, x: 0, y: 0 }));
});
