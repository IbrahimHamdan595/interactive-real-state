import { cleanUtm, type EnquiryField } from "@/lib/enquiry";

export type EnquiryResult =
  | { status: "idle" }
  | { status: "invalid"; errors: EnquiryField[] }
  | { status: "sent"; unit?: string; date: string }
  | { status: "unavailable" | "limited" | "unverified" };

const FIELDS = ["name", "countryCode", "phone", "date", "visitType", "unit", "locale", "message"] as const;

// Storage can be blocked or hold anything, so a failure sends no utm rather than no lead.
function storedUtm() {
  try {
    return cleanUtm(JSON.parse(sessionStorage.getItem("utm") ?? "{}"));
  } catch {
    return {};
  }
}

export async function sendEnquiry(_prev: EnquiryResult, form: FormData): Promise<EnquiryResult> {
  const text = (key: string) => String(form.get(key) ?? "");
  const body = { ...Object.fromEntries(FIELDS.map((k) => [k, text(k)])), token: text("cf-turnstile-response"), utm: storedUtm() };
  try {
    const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 403) return { status: "unverified" };
    if (res.status === 429) return { status: "limited" };
    if (res.status === 200) {
      const { unit, date } = (await res.json()) as { unit?: string; date: string };
      return { status: "sent", unit, date };
    }
    if (res.status === 400) {
      const { errors } = (await res.json()) as { errors?: EnquiryField[] };
      if (Array.isArray(errors) && errors.length) return { status: "invalid", errors };
    }
  } catch {
    // Offline or an unreadable reply: the visitor still gets the WhatsApp route below.
  }
  return { status: "unavailable" };
}
