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
    await withDb((db) => db.collection("units").updateOne({ code: update.code }, { $set: { status: update.status, updatedAt: new Date() } }));
    updateTag("catalog");
    return update;
  } catch {
    // AccessDenied (requireStaff turns every failure into it) or Atlas unreachable: nothing confirmed written, so the cell says "Not saved".
    return { ok: false };
  }
}
