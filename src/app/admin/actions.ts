"use server";

import { updateTag } from "next/cache";
import { listUnits } from "@/data";
import type { Status } from "@/data/types";
import { parseStatusUpdate } from "@/lib/admin";
import { requireStaff } from "@/server/auth";
import { withDb } from "@/server/db";

type Result = { ok: boolean; code?: string; status?: Status };

export async function setUnitStatus(_prev: Result | null, form: FormData): Promise<Result> {
  try {
    await requireStaff(["owner", "sales", "editor"]);
    const update = parseStatusUpdate(form, new Set((await listUnits({})).map((u) => u.code)));
    if (!update.ok) return { ok: false };
    try {
      const res = await withDb((db) => db.collection("units").updateOne({ code: update.code }, { $set: { status: update.status, updatedAt: new Date() } }));
      if (res.matchedCount === 0) return { ok: false };
    } catch (e) {
      // Fixed message and error name only: driver messages can carry hostnames, and the code is user-supplied.
      console.error("admin: unit status write failed", e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
    updateTag("catalog");
    return update;
  } catch {
    // AccessDenied (requireStaff turns every failure into it) or a catalog read failure: silent, the cell says "Not saved".
    return { ok: false };
  }
}
