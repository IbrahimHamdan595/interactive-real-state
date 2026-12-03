import { afterEach, describe, expect, it, vi } from "vitest";
import { settle, transitionPlan, zoomTransform } from "@/lib/zoom";

describe("zoomTransform", () => {
  it("centres an already-centred region without moving", () => {
    const t = zoomTransform({ x: 1728, y: 972, width: 384, height: 216 }, { width: 3840, height: 2160 }, { width: 400, height: 800 });
    expect(t.scale).toBeCloseTo(2.53125, 4);
    expect(t.x).toBeCloseTo(0, 4);
    expect(t.y).toBeCloseTo(0, 4);
  });
  it("moves an off-centre region to the middle and caps the scale", () => {
    const t = zoomTransform({ x: 960, y: 540, width: 384, height: 216 }, { width: 3840, height: 2160 }, { width: 1920, height: 1080 });
    expect(t).toEqual({ scale: 4, x: 1536, y: 864 });
  });
  it("stops at the render's edge instead of showing the frame behind it", () => {
    const t = zoomTransform({ x: 0, y: 0, width: 384, height: 216 }, { width: 3840, height: 2160 }, { width: 1920, height: 1080 });
    expect(t).toEqual({ scale: 4, x: 2880, y: 1620 });
  });
  it("stops at the frame's edge when cover has cropped the render (object-fit clips the crop)", () => {
    const t = zoomTransform({ x: 0, y: 972, width: 384, height: 216 }, { width: 3840, height: 2160 }, { width: 400, height: 800 });
    expect(t.scale).toBeCloseTo(2.53125, 4);
    expect(t.x).toBeCloseTo(306.25, 4);
    expect(t.y).toBeCloseTo(0, 4);
  });
  it("never zooms out for a region larger than the frame", () => {
    const t = zoomTransform({ x: 0, y: 0, width: 3840, height: 2160 }, { width: 3840, height: 2160 }, { width: 1920, height: 1080 });
    expect(t.scale).toBe(1);
    expect(t.x).toBeCloseTo(0, 4);
    expect(t.y).toBeCloseTo(0, 4);
  });
});

describe("transitionPlan", () => {
  it("plans the brief's zoom and cross-fade", () =>
    expect(transitionPlan(false)).toEqual({ zoomMs: 900, fadeMs: 400, ease: [0.65, 0, 0.35, 1] }));
  it("plans a 200 ms fade with no zoom under reduced motion", () =>
    expect(transitionPlan(true)).toEqual({ zoomMs: 0, fadeMs: 200, ease: [0.65, 0, 0.35, 1] }));
});

describe("settle", () => {
  afterEach(() => vi.useRealTimers());
  const after = (ms: number, fail = false) =>
    new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error("decode")) : resolve()), ms));

  it("stays quiet when the wait ends within the notice time", async () => {
    vi.useFakeTimers();
    const slow = vi.fn();
    const done = settle(after(100), 300, slow);
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(slow).not.toHaveBeenCalled();
  });
  it("calls slow once when the wait passes the notice time, and resolves when the work does", async () => {
    vi.useFakeTimers();
    const slow = vi.fn();
    let resolved = false;
    void settle(after(500), 300, slow).then(() => (resolved = true));
    await vi.advanceTimersByTimeAsync(299);
    expect(slow).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(slow).toHaveBeenCalledTimes(1);
    expect(resolved).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(resolved).toBe(true);
    expect(slow).toHaveBeenCalledTimes(1);
  });
  it("resolves even when the work fails, so a failed decode never blocks navigation", async () => {
    vi.useFakeTimers();
    const done = settle(after(50, true), 300, () => {});
    await vi.advanceTimersByTimeAsync(50);
    await expect(done).resolves.toBeUndefined();
  });
  it("stops waiting at the cap, so a stalled decode cannot hold the spinner and the controls", async () => {
    vi.useFakeTimers();
    let resolved = false;
    void settle(new Promise(() => {}), 300, () => {}, 8000).then(() => (resolved = true));
    await vi.advanceTimersByTimeAsync(7999);
    expect(resolved).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(resolved).toBe(true);
  });
});
