import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const db = vi.hoisted(() => ({ media: null as null | Doc, docs: {} as Record<string, Doc | null>, updates: [] as unknown[][], matched: 1, units: 0 }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) =>
    fn({
      collection: (name: string) => ({
        findOne: async () => (name === "media" ? db.media : db.docs[name] ?? null),
        countDocuments: async () => db.units,
        updateOne: async (...args: unknown[]) => (db.updates.push(args), { matchedCount: db.matched }),
      }),
    }),
}));

import { assignImage, deleteFloor, insertFloor, updateBuilding, updateBuildingOutlines, updateFloorOutlines } from "@/server/content";

const key = `dev/sample-compound/${"a".repeat(64)}.png`;
const src = `/media/${key}`;
const big = { width: 3840, height: 2160 };
const by = "ed@x.co";
const stamp = { updatedAt: expect.any(Date), updatedBy: by };

beforeEach(() => {
  db.media = big;
  db.docs = {};
  db.updates = [];
  db.matched = 1;
  db.units = 0;
});

it("sets the tower and scales its floor outlines in one write", async () => {
  db.docs.buildings = { tower: { src: "x", width: 1920, height: 1080 }, floors: [{ number: 1, d: "M 10 10 L 20 10 L 20 20 Z" }, { number: 2, d: "" }] };
  await expect(assignImage({ kind: "tower", building: "a" }, key, by)).resolves.toEqual({ ok: true, resized: true, aspectChanged: false });
  expect(db.updates).toEqual([[{ slug: "a" }, { $set: { tower: { src, width: 3840, height: 2160 }, floors: [{ number: 1, d: "M 20 20 L 40 20 L 40 40 Z" }, { number: 2, d: "" }], ...stamp } }]]);
});

it("writes only the render for a first image", async () => {
  db.docs.buildings = { tower: null, floors: [{ number: 1, d: "M 10 10 L 20 10 L 20 20 Z" }] };
  await expect(assignImage({ kind: "tower", building: "a" }, key, by)).resolves.toEqual({ ok: true, resized: false, aspectChanged: false });
  expect(db.updates).toEqual([[{ slug: "a" }, { $set: { tower: { src, width: 3840, height: 2160 }, ...stamp } }]]);
});

it("scales the aerial's building outlines", async () => {
  db.docs.projects = { aerial: { src: "x", width: 1920, height: 1080 }, buildingPaths: [{ building: "a", d: "M 10 10 L 20 10 L 20 20 Z" }] };
  await assignImage({ kind: "aerial" }, key, by);
  expect(db.updates).toEqual([[{}, { $set: { aerial: { src, width: 3840, height: 2160 }, buildingPaths: [{ building: "a", d: "M 20 20 L 40 20 L 40 40 Z" }], ...stamp } }]]);
});

it("scales a cutaway's room dots, rounded", async () => {
  db.media = { width: 3840, height: 1080 };
  db.docs.unitTypes = { cutaway: { src: "x", width: 1920, height: 1080 }, rooms: [{ slug: "living", dotX: 101, dotY: 51 }] };
  await expect(assignImage({ kind: "cutaway", building: "a", type: "a1" }, key, by)).resolves.toEqual({ ok: true, resized: true, aspectChanged: true });
  expect(db.updates).toEqual([[{ building: "a", slug: "a1" }, { $set: { cutaway: { src, width: 3840, height: 1080 }, rooms: [{ slug: "living", dotX: 202, dotY: 51 }], ...stamp } }]]);
});

it("writes a room still through arrayFilters and moves nothing", async () => {
  db.docs.unitTypes = { rooms: [{ slug: "living", image: { src: "x", width: 1920, height: 1080 } }] };
  await expect(assignImage({ kind: "room", building: "a", type: "a1", room: "living" }, key, by)).resolves.toEqual({ ok: true, resized: true, aspectChanged: false });
  expect(db.updates).toEqual([[{ building: "a", slug: "a1" }, { $set: { "rooms.$[r].image": { src, width: 3840, height: 2160 }, ...stamp } }, { arrayFilters: [{ "r.slug": "living" }] }]]);
});

it("is { ok: false } with no write when the media document is missing", async () => {
  db.media = null;
  await expect(assignImage({ kind: "aerial" }, key, by)).resolves.toEqual({ ok: false });
  expect(db.updates).toEqual([]);
});

it("is { ok: false } when the slot's document is missing or matches nothing", async () => {
  await expect(assignImage({ kind: "tower", building: "zzz" }, key, by)).resolves.toEqual({ ok: false });
  db.docs.buildings = { tower: null, floors: [] };
  db.matched = 0;
  await expect(assignImage({ kind: "tower", building: "a" }, key, by)).resolves.toEqual({ ok: false });
});

it("writes the building outlines without the empty ones", async () => {
  await expect(updateBuildingOutlines([{ id: "a", d: "M 0 0 L 10 0 L 10 10 Z" }, { id: "b", d: "" }], by)).resolves.toEqual({ ok: true });
  expect(db.updates).toEqual([[{}, { $set: { buildingPaths: [{ building: "a", d: "M 0 0 L 10 0 L 10 10 Z" }], ...stamp } }]]);
});

it("is { ok: false } when no project matches the outline write", async () => {
  db.matched = 0;
  await expect(updateBuildingOutlines([], by)).resolves.toEqual({ ok: false });
});

describe("buildings and floors", () => {
  const name = { en: "A", ar: "أ" };
  const details = { name, sortOrder: 2, published: true };
  const tower = { src: "x", width: 100, height: 100 };

  it("refuses to publish an incomplete building and writes nothing", async () => {
    db.docs.buildings = { tower: null, floors: [{ number: 1, d: "M 0 0 Z" }] };
    await expect(updateBuilding("a", details, by)).resolves.toEqual({ ok: false, error: "publish-incomplete" });
    expect(db.updates).toEqual([]);
  });

  it("saves exactly name, sort order, published and the stamp", async () => {
    db.docs.buildings = { tower, floors: [{ number: 1, d: "M 0 0 Z" }] };
    await expect(updateBuilding("a", details, by)).resolves.toEqual({ ok: true });
    expect(db.updates).toEqual([[{ slug: "a" }, { $set: { name, sortOrder: 2, published: true, ...stamp } }]]);
  });

  it("saves an unpublished building without the publish check", async () => {
    db.docs.buildings = { tower: null, floors: [] };
    await expect(updateBuilding("a", { ...details, published: false }, by)).resolves.toEqual({ ok: true });
    expect(db.updates).toHaveLength(1);
  });

  it("is { ok: false } for an unknown building or no match", async () => {
    await expect(updateBuilding("zzz", details, by)).resolves.toEqual({ ok: false });
    db.docs.buildings = { tower, floors: [{ number: 1, d: "M 0 0 Z" }] };
    db.matched = 0;
    await expect(updateBuilding("a", details, by)).resolves.toEqual({ ok: false });
  });

  it("pushes an undrawn floor unless the number exists", async () => {
    await expect(insertFloor("a", 9, by)).resolves.toEqual({ ok: true });
    expect(db.updates).toEqual([[{ slug: "a", "floors.number": { $ne: 9 } }, { $push: { floors: { number: 9, d: "" } }, $set: stamp }]]);
    db.matched = 0;
    await expect(insertFloor("a", 9, by)).resolves.toEqual({ ok: false, error: "floor-exists" });
  });

  it("keeps a floor that has units", async () => {
    db.units = 3;
    await expect(deleteFloor("a", 9, by)).resolves.toEqual({ ok: false, error: "floor-has-units" });
    expect(db.updates).toEqual([]);
  });

  it("pulls a floor with no units", async () => {
    await expect(deleteFloor("a", 9, by)).resolves.toEqual({ ok: true });
    expect(db.updates).toEqual([[{ slug: "a" }, { $pull: { floors: { number: 9 } }, $set: stamp }]]);
  });

  it("changes only d, keeping every floor's number and order", async () => {
    db.docs.buildings = { floors: [{ number: 2, d: "old" }, { number: 1, d: "" }, { number: 3, d: "keep" }] };
    await expect(updateFloorOutlines("a", [{ id: "1", d: "M 1 1 Z" }, { id: "2", d: "" }, { id: "3", d: "keep" }], by)).resolves.toEqual({ ok: true });
    expect(db.updates).toEqual([[{ slug: "a" }, { $set: { floors: [{ number: 2, d: "" }, { number: 1, d: "M 1 1 Z" }, { number: 3, d: "keep" }], ...stamp } }]]);
  });

  it("is { ok: false } when the building is missing", async () => {
    await expect(updateFloorOutlines("zzz", [], by)).resolves.toEqual({ ok: false });
  });
});
