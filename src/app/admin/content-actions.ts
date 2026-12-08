"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { updateTag } from "next/cache";
import { getCatalog } from "@/data";
import { intField, l10nField, parseBuildingDetails, parseUnitTypeDetails, roomSlug, slotExists, slugify, TEXT_MAX, type Slot } from "@/lib/content";
import { parseDots, parseOutlines } from "@/lib/hotspots";
import { isMediaKey } from "@/lib/media";
import { requireStaff } from "@/server/auth";
import { assignImage, deleteFloor, deleteRoom, insertFloor, insertRoom, updateBuilding, updateBuildingOutlines, updateFloorOutlines, updateRoomDots, updateRoomName, updateUnitType } from "@/server/content";
import type { MediaEnv } from "@/server/media";

export async function setImage(slot: Slot, key: string): Promise<{ ok: boolean; resized?: boolean; aspectChanged?: boolean }> {
  try {
    const staff = await requireStaff(["owner", "editor"]);
    const { MEDIA_PREFIX } = getCloudflareContext().env as unknown as MediaEnv;
    let res;
    try {
      if (typeof key !== "string" || !isMediaKey(key, MEDIA_PREFIX) || !slotExists(await getCatalog(), slot)) return { ok: false };
      res = await assignImage(slot, key, staff.email);
    } catch (e) {
      console.error("admin: image write failed", e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
    if (!res.ok) return { ok: false };
    updateTag("catalog");
    return res;
  } catch {
    // AccessDenied or AdminUnavailable from requireStaff: silent.
    return { ok: false };
  }
}

export async function saveBuildingOutlines(shapes: unknown): Promise<{ ok: boolean }> {
  try {
    const staff = await requireStaff(["owner", "editor"]);
    try {
      const { project, buildings } = await getCatalog();
      const outlines = parseOutlines(shapes, new Set(buildings.map((b) => b.slug)), project.aerial);
      if (!outlines || !(await updateBuildingOutlines(outlines, staff.email)).ok) return { ok: false };
    } catch (e) {
      console.error("admin: outline write failed", e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
    updateTag("catalog");
    return { ok: true };
  } catch {
    // AccessDenied or AdminUnavailable from requireStaff: silent.
    return { ok: false };
  }
}

export type FormState = { ok: boolean; message?: string } | null;

const COPY = {
  failed: "Not saved. Try again.",
  details: "Fill in the English and Arabic name (up to 80 characters) and a sort order from 0 to 999.",
  floor: "Enter a floor number from -5 to 200.",
  "publish-incomplete": "Add a tower render and draw at least one floor before publishing.",
  "floor-exists": "That floor already exists.",
  "floor-has-units": "This floor has units, so it can't be removed.",
  unitType: "Fill in English and Arabic (names up to 80 characters, descriptions up to 600). Bedrooms and baths are 0–10; area is 10–2,000 m².",
  "room-exists": "A room with this English name already exists.",
  "no-slug": "Use Latin letters or digits in the English name.",
};

// The shared order for a building write: staff check, then `run` (parse, check the catalog, write), then the tag, only after success.
async function buildingWrite(log: string, run: (email: string) => Promise<FormState>): Promise<FormState> {
  try {
    const staff = await requireStaff(["owner", "editor"]);
    let res: FormState;
    try {
      res = await run(staff.email);
    } catch (e) {
      console.error(log, e instanceof Error ? e.name : "unknown");
      return { ok: false, message: COPY.failed };
    }
    if (res?.ok) updateTag("catalog");
    return res;
  } catch {
    // AccessDenied or AdminUnavailable from requireStaff: silent.
    return { ok: false, message: COPY.failed };
  }
}

const failure = (r: { ok: boolean; error?: string }): FormState => ({ ok: false, message: COPY[(r.error as keyof typeof COPY) ?? "failed"] ?? COPY.failed });
const findBuilding = async (slug: string) => (await getCatalog()).buildings.find((b) => b.slug === slug);

export async function saveBuilding(slug: string, _prev: FormState, form: FormData): Promise<FormState> {
  return buildingWrite("admin: building write failed", async (email) => {
    const details = parseBuildingDetails(form);
    if (!details) return { ok: false, message: COPY.details };
    if (!(await findBuilding(slug))) return failure({ ok: false });
    const res = await updateBuilding(slug, details, email);
    return res.ok ? { ok: true, message: "Saved" } : failure(res);
  });
}

export async function addFloor(slug: string, _prev: FormState, form: FormData): Promise<FormState> {
  return buildingWrite("admin: floor write failed", async (email) => {
    const number = intField(form, "number", -5, 200);
    if (number === null) return { ok: false, message: COPY.floor };
    if (!(await findBuilding(slug))) return failure({ ok: false });
    const res = await insertFloor(slug, number, email);
    return res.ok ? { ok: true, message: `Floor ${number} added` } : failure(res);
  });
}

export async function removeFloor(slug: string, _prev: FormState, form: FormData): Promise<FormState> {
  return buildingWrite("admin: floor write failed", async (email) => {
    const number = intField(form, "number", -5, 200);
    const building = await findBuilding(slug);
    if (number === null || !building?.floors.some((f) => f.number === number)) return failure({ ok: false });
    const res = await deleteFloor(slug, number, email);
    return res.ok ? { ok: true, message: `Floor ${number} removed` } : failure(res);
  });
}

export async function saveFloorOutlines(slug: string, shapes: unknown): Promise<{ ok: boolean }> {
  const res = await buildingWrite("admin: outline write failed", async (email) => {
    const building = await findBuilding(slug);
    if (!building?.tower) return { ok: false };
    const outlines = parseOutlines(shapes, new Set(building.floors.map((f) => String(f.number))), building.tower);
    return { ok: !!outlines && (await updateFloorOutlines(slug, outlines, email)).ok };
  });
  return { ok: !!res?.ok };
}

const findType = async (building: string, type: string) => (await getCatalog()).unitTypes.find((t) => t.building === building && t.slug === type);
const LOG_TYPE = "admin: unit type write failed";

export async function saveUnitType(building: string, type: string, _prev: FormState, form: FormData): Promise<FormState> {
  return buildingWrite(LOG_TYPE, async (email) => {
    const details = parseUnitTypeDetails(form);
    if (!details) return { ok: false, message: COPY.unitType };
    if (!(await findType(building, type))) return failure({ ok: false });
    return (await updateUnitType(building, type, details, email)).ok ? { ok: true, message: "Saved" } : failure({ ok: false });
  });
}

export async function addRoom(building: string, type: string, form: FormData): Promise<FormState> {
  return buildingWrite(LOG_TYPE, async (email) => {
    const name = l10nField(form, "name", TEXT_MAX.name);
    const key = String(form.get("key") ?? "");
    const { MEDIA_PREFIX } = getCloudflareContext().env as unknown as MediaEnv;
    if (!name) return { ok: false, message: COPY.unitType };
    if (!slugify(name.en)) return { ok: false, message: COPY["no-slug"] };
    const unitType = await findType(building, type);
    if (!unitType || !isMediaKey(key, MEDIA_PREFIX)) return failure({ ok: false });
    if (!roomSlug(name, unitType.rooms.map((r) => r.slug))) return failure({ ok: false, error: "room-exists" });
    const res = await insertRoom(building, type, name, key, email);
    return res.ok ? { ok: true, message: `${name.en} added` } : failure(res);
  });
}

export async function saveRoomName(building: string, type: string, room: string, _prev: FormState, form: FormData): Promise<FormState> {
  return buildingWrite(LOG_TYPE, async (email) => {
    const name = l10nField(form, "name", TEXT_MAX.name);
    if (!name) return { ok: false, message: COPY.unitType };
    if (!(await findType(building, type))?.rooms.some((r) => r.slug === room)) return failure({ ok: false });
    return (await updateRoomName(building, type, room, name, email)).ok ? { ok: true, message: "Saved" } : failure({ ok: false });
  });
}

// The form carries nothing: the room is in the bound arguments.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function removeRoom(building: string, type: string, room: string, _prev: FormState, _form: FormData): Promise<FormState> {
  return buildingWrite(LOG_TYPE, async (email) => {
    if (!(await findType(building, type))?.rooms.some((r) => r.slug === room)) return failure({ ok: false });
    return (await deleteRoom(building, type, room, email)).ok ? { ok: true, message: "Room removed" } : failure({ ok: false });
  });
}

export async function saveRoomDots(building: string, type: string, shapes: unknown): Promise<{ ok: boolean }> {
  const res = await buildingWrite("admin: dot write failed", async (email) => {
    const unitType = await findType(building, type);
    if (!unitType) return { ok: false };
    const dots = parseDots(shapes, new Set(unitType.rooms.map((r) => r.slug)), unitType.cutaway);
    return { ok: !!dots && (await updateRoomDots(building, type, dots, email)).ok };
  });
  return { ok: !!res?.ok };
}
