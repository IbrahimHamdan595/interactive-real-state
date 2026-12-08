import type { Building, Floor, L10n, Render, Room } from "../data/types.ts";
import { scalePath } from "../lib/geometry.ts";
import { canPublish, rescale, type Slot } from "../lib/content.ts";
import { PROJECTIONS } from "./catalog.ts";
import { withDb } from "./db.ts";

type Result = { ok: true; resized: boolean; aspectChanged: boolean } | { ok: false };

// Reads the media row and the slot's current render, then writes the new render and the coordinates that sit on it in one update.
export async function assignImage(slot: Slot, key: string, by: string): Promise<Result> {
  return withDb(async (db) => {
    const media = await db.collection("media").findOne({ key }, { projection: { _id: 0, width: 1, height: 1 } });
    if (!media) return { ok: false };
    const size = { width: media.width as number, height: media.height as number };
    const render: Render = { src: `/media/${key}`, ...size };
    const stamp = { updatedAt: new Date(), updatedBy: by };
    const scaleRooms = (rooms: Room[], r: { sx: number; sy: number }) => rooms.map((x) => ({ ...x, dotX: Math.round(x.dotX * r.sx), dotY: Math.round(x.dotY * r.sy) }));

    let collection: string, filter: Record<string, string>, set: Record<string, unknown>, ratio: ReturnType<typeof rescale>, options: { arrayFilters: object[] } | undefined;
    if (slot.kind === "aerial") {
      const doc = await db.collection("projects").findOne({}, { projection: { _id: 0, aerial: 1, buildingPaths: 1 } });
      if (!doc) return { ok: false };
      ratio = rescale(doc.aerial as Render | null, size);
      collection = "projects";
      filter = {};
      set = { aerial: render, ...(ratio && { buildingPaths: (doc.buildingPaths as { building: string; d: string }[]).map((p) => ({ ...p, d: scalePath(p.d, ratio!.sx, ratio!.sy) })) }) };
    } else if (slot.kind === "tower") {
      const doc = await db.collection("buildings").findOne({ slug: slot.building }, { projection: { _id: 0, tower: 1, floors: 1 } });
      if (!doc) return { ok: false };
      ratio = rescale(doc.tower as Render | null, size);
      collection = "buildings";
      filter = { slug: slot.building };
      // A floor with no outline yet stays "".
      set = { tower: render, ...(ratio && { floors: (doc.floors as Floor[]).map((f) => ({ ...f, d: f.d && scalePath(f.d, ratio!.sx, ratio!.sy) })) }) };
    } else {
      const doc = await db.collection("unitTypes").findOne({ building: slot.building, slug: slot.type }, { projection: { _id: 0, cutaway: 1, rooms: 1 } });
      if (!doc) return { ok: false };
      collection = "unitTypes";
      filter = { building: slot.building, slug: slot.type };
      if (slot.kind === "cutaway") {
        ratio = rescale(doc.cutaway as Render | null, size);
        set = { cutaway: render, ...(ratio && { rooms: scaleRooms(doc.rooms as Room[], ratio) }) };
      } else {
        // A room still has no coordinates riding on it, but "resized" still reports a size change.
        ratio = rescale((doc.rooms as Room[]).find((r) => r.slug === slot.room)?.image ?? null, size);
        set = { "rooms.$[r].image": render };
        options = { arrayFilters: [{ "r.slug": slot.room }] };
      }
    }

    const res = await db.collection(collection).updateOne(filter, { $set: { ...set, ...stamp } }, ...(options ? [options] : []));
    if (res.matchedCount === 0) return { ok: false };
    return { ok: true, resized: !!ratio, aspectChanged: !!ratio && Math.abs(ratio.sx - ratio.sy) > 0.01 };
  });
}

// The aerial's outlines, in the order given; an empty outline takes the building off the aerial.
export async function updateBuildingOutlines(outlines: { id: string; d: string }[], by: string): Promise<{ ok: boolean }> {
  return withDb(async (db) => {
    const buildingPaths = outlines.filter((o) => o.d).map((o) => ({ building: o.id, d: o.d }));
    const res = await db.collection("projects").updateOne({}, { $set: { buildingPaths, updatedAt: new Date(), updatedBy: by } });
    return { ok: res.matchedCount > 0 };
  });
}

const stampOf = (by: string) => ({ updatedAt: new Date(), updatedBy: by });

export async function updateBuilding(slug: string, details: { name: L10n; sortOrder: number; published: boolean }, by: string): Promise<{ ok: true } | { ok: false; error?: "publish-incomplete" }> {
  return withDb(async (db) => {
    const b = (await db.collection("buildings").findOne({ slug }, { projection: PROJECTIONS.buildings })) as Building | null;
    if (!b) return { ok: false };
    if (details.published && !canPublish(b)) return { ok: false, error: "publish-incomplete" };
    const res = await db.collection("buildings").updateOne({ slug }, { $set: { ...details, ...stampOf(by) } });
    return res.matchedCount > 0 ? { ok: true } : { ok: false };
  });
}

// The filter refuses a number the building already has.
export async function insertFloor(slug: string, number: number, by: string): Promise<{ ok: true } | { ok: false; error: "floor-exists" }> {
  return withDb(async (db) => {
    const res = await db.collection("buildings").updateOne({ slug, "floors.number": { $ne: number } }, { $push: { floors: { number, d: "" } }, $set: stampOf(by) } as never);
    return res.matchedCount > 0 ? { ok: true } : { ok: false, error: "floor-exists" };
  });
}

export async function deleteFloor(slug: string, number: number, by: string): Promise<{ ok: true } | { ok: false; error?: "floor-has-units" }> {
  return withDb(async (db) => {
    if ((await db.collection("units").countDocuments({ building: slug, floor: number })) > 0) return { ok: false, error: "floor-has-units" };
    const res = await db.collection("buildings").updateOne({ slug }, { $pull: { floors: { number } }, $set: stampOf(by) } as never);
    return res.matchedCount > 0 ? { ok: true } : { ok: false };
  });
}

// Replaces only each floor's outline; ids are floor numbers.
export async function updateFloorOutlines(slug: string, outlines: { id: string; d: string }[], by: string): Promise<{ ok: boolean }> {
  return withDb(async (db) => {
    const doc = await db.collection("buildings").findOne({ slug }, { projection: { _id: 0, floors: 1 } });
    if (!doc) return { ok: false };
    const d = new Map(outlines.map((o) => [o.id, o.d]));
    const floors = (doc.floors as Floor[]).map((f) => ({ ...f, d: d.get(String(f.number)) ?? f.d }));
    const res = await db.collection("buildings").updateOne({ slug }, { $set: { floors, ...stampOf(by) } });
    return { ok: res.matchedCount > 0 };
  });
}
