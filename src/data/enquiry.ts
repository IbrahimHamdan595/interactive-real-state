"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { validateEnquiry, type EnquiryField } from "@/lib/enquiry";

export type EnquiryResult =
  | { status: "idle" }
  | { status: "invalid"; errors: EnquiryField[] }
  | { status: "sent"; unit?: string; date: string }
  | { status: "unavailable" };

// FormData entries can be files; anything that is not text counts as empty.
const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

// Prototype: stores nothing. "sent" only under the local ENQUIRY_DEMO=1 flag; Plan 4 replaces the body.
export async function submitEnquiry(_prev: EnquiryResult, form: FormData): Promise<EnquiryResult> {
  const checked = validateEnquiry(
    {
      name: text(form, "name"),
      countryCode: text(form, "countryCode"),
      phone: text(form, "phone"),
      date: text(form, "date"),
      visitType: text(form, "visitType"),
      unit: text(form, "unit"),
    },
    new Date(),
  );
  if (!checked.ok) return { status: "invalid", errors: checked.errors };
  const { ENQUIRY_DEMO } = getCloudflareContext().env as { ENQUIRY_DEMO?: string };
  return ENQUIRY_DEMO === "1" ? { status: "sent", unit: checked.value.unit, date: checked.value.date } : { status: "unavailable" };
}
