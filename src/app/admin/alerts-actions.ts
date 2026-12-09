"use server";

import { revalidatePath } from "next/cache";
import { parseRecipients } from "@/lib/recipients";
import { requireStaff } from "@/server/auth";
import { writeRecipients } from "@/server/recipients";
import type { FormState } from "./content-actions";

// Order: owner check (rejects for anyone else), parse, then one write. No updateTag: recipients are not in the catalog.
export async function saveAlertRecipients(_prev: FormState, form: FormData): Promise<FormState> {
  const owner = await requireStaff(["owner"]);
  const parsed = parseRecipients(String(form.get("emails") ?? ""), String(form.get("numbers") ?? ""));
  if (!parsed.ok) return { ok: false, message: parsed.field === "emails" ? "Check the email list." : "Check the WhatsApp numbers. Use the +961 format." };
  try {
    if (await writeRecipients(parsed.value, owner.email)) {
      revalidatePath("/admin/compound"); // the form resets to its defaults after an action, so they must be the saved list
      return { ok: true, message: "Saved." };
    }
  } catch (e) {
    console.error("alerts: recipients save failed", e instanceof Error ? e.name : "unknown");
  }
  return { ok: false, message: "Not saved. Try again." };
}
