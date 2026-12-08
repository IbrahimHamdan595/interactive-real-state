"use server";

import { updateTag } from "next/cache";
import { getCatalog } from "@/data";
import type { Status } from "@/data/types";
import { parseStatusUpdate } from "@/lib/admin";
import { requireStaff } from "@/server/auth";
import { withDb } from "@/server/db";

type Result = { ok: boolean; code?: string; status?: Status };

export async function setUnitStatus(_prev: Result | null, form: FormData): Promise<Result> {
  try {
    const staff = await requireStaff(["owner", "sales", "editor"]);
    let codes: Set<string>;
    try {
      codes = new Set((await getCatalog()).units.map((u) => u.code));
    } catch (e) {
      console.error("admin: catalog read failed", e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
    const update = parseStatusUpdate(form, codes);
    if (!update.ok) return { ok: false };
    try {
      const res = await withDb((db) => db.collection("units").updateOne({ code: update.code }, { $set: { status: update.status, updatedAt: new Date(), updatedBy: staff.email } }));
      if (res.matchedCount === 0) return { ok: false };
    } catch (e) {
      // Fixed message and error name only: driver messages can carry hostnames, and the code is user-supplied.
      console.error("admin: unit status write failed", e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
    updateTag("catalog");
    return update;
  } catch {
    // AccessDenied or AdminUnavailable from requireStaff: silent, the cell says "Not saved".
    return { ok: false };
  }
}
