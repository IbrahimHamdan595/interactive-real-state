import { describe, expect, it } from "vitest";
import { doubleTapZoom, isDoubleTap, pinchScale } from "@/lib/pinch";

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

describe("isDoubleTap", () => {
  // The last tap (a press released without panning), then the next press: time in ms, position in px.
  const tap = { t: 1000, x: 100, y: 100 };

  it("needs a tap before it", () => expect(isDoubleTap(null, { t: 1100, x: 100, y: 100 })).toBe(false));
  it("is a second press within 300 ms and 40 px", () => expect(isDoubleTap(tap, { t: 1299, x: 124, y: 130 })).toBe(true));
  it("is not a press 300 ms or more after the tap", () => expect(isDoubleTap(tap, { t: 1300, x: 100, y: 100 })).toBe(false));
  it("is not a press 40 px or more away (a quick re-grab while panning)", () =>
    expect(isDoubleTap(tap, { t: 1100, x: 124, y: 132 })).toBe(false));
});
