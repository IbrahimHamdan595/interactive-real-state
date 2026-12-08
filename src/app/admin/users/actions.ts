"use server";

import { revalidatePath } from "next/cache";
import type { Role } from "@/server/auth";
import { requireStaff } from "@/server/auth";
import { parseStaffInput } from "@/lib/staff";
import { deleteStaff, upsertStaff } from "@/server/staff";

export type StaffResult = { ok: true; email: string; role?: Role } | { ok: false; error?: "self" } | null;

// Order: owner check, parse, self check, then one database call. The owner can never change or remove their own row.
async function staffWrite(form: FormData, withRole: boolean, run: (email: string, role: Role | undefined, by: string) => Promise<boolean>): Promise<StaffResult> {
  try {
    const owner = await requireStaff(["owner"]);
    const parsed = withRole ? parseStaffInput(form.get("email"), form.get("role")) : parseStaffInput(form.get("email"), "sales");
    if (!parsed) return { ok: false };
    if (parsed.email === owner.email.toLowerCase()) return { ok: false, error: "self" };
    const role = withRole ? parsed.role : undefined;
    try {
      if (!(await run(parsed.email, role, owner.email))) return { ok: false };
    } catch (e) {
      console.error("admin: staff write failed", e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
    return { ok: true, email: parsed.email, ...(role && { role }) };
  } catch {
    // AccessDenied or AdminUnavailable from requireStaff: silent.
    return { ok: false };
  }
}

export async function saveStaff(_prev: StaffResult, form: FormData): Promise<StaffResult> {
  const res = await staffWrite(form, true, async (email, role, by) => (await upsertStaff(email, role!, by), true));
  if (res?.ok) revalidatePath("/admin/users");
  return res;
}

// No revalidate: the row stays mounted to show the checklist.
export async function removeStaff(_prev: StaffResult, form: FormData): Promise<StaffResult> {
  return staffWrite(form, false, (email) => deleteStaff(email));
}
