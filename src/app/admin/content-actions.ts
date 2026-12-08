"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { updateTag } from "next/cache";
import { getCatalog } from "@/data";
import { slotExists, type Slot } from "@/lib/content";
import { parseOutlines } from "@/lib/hotspots";
import { isMediaKey } from "@/lib/media";
import { requireStaff } from "@/server/auth";
import { assignImage, updateBuildingOutlines } from "@/server/content";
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
