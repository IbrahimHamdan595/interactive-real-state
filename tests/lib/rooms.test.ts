import { describe, expect, it } from "vitest";
import { adjacentRooms, stepForEvent, stepForKey } from "@/lib/rooms";

const rooms = [{ slug: "living" }, { slug: "kitchen" }, { slug: "bedroom" }, { slug: "bath" }];

describe("adjacentRooms", () => {
  it("finds neighbours in the middle", () =>
    expect(adjacentRooms(rooms, "kitchen")).toEqual({ prev: rooms[0], next: rooms[2], index: 1, total: 4 }));
  it("wraps at the ends", () => {
    expect(adjacentRooms(rooms, "living").prev).toBe(rooms[3]);
    expect(adjacentRooms(rooms, "bath").next).toBe(rooms[0]);
  });
  it("rejects an unknown room", () => expect(() => adjacentRooms(rooms, "garage")).toThrow());
});

describe("stepForKey", () => {
  it("maps arrows to reading direction", () => {
    expect(stepForKey("ArrowRight", "ltr")).toBe(1);
    expect(stepForKey("ArrowRight", "rtl")).toBe(-1);
    expect(stepForKey("ArrowLeft", "rtl")).toBe(1);
    expect(stepForKey("Enter", "ltr")).toBe(0);
  });
});

describe("stepForEvent", () => {
  const ev = { key: "ArrowRight", defaultPrevented: false, repeat: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
  it("steps on a plain arrow", () => expect(stepForEvent(ev, "ltr", false)).toBe(1));
  it("ignores handled, repeated, modified and blocked events", () => {
    expect(stepForEvent({ ...ev, defaultPrevented: true }, "ltr", false)).toBe(0);
    expect(stepForEvent({ ...ev, repeat: true }, "ltr", false)).toBe(0);
    expect(stepForEvent({ ...ev, ctrlKey: true }, "ltr", false)).toBe(0);
    expect(stepForEvent(ev, "ltr", true)).toBe(0);
  });
});
