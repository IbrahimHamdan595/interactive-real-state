import type { Recipients } from "./leads.ts";

export const MAX_RECIPIENTS = 10;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVISIBLE = /[\p{Cc}\p{Cf}]/u;
const PHONE = /^\+[1-9]\d{6,14}$/;

const items = (raw: string, clean: (s: string) => string) => [...new Set(raw.split(/[\n,]/).map((s) => clean(s.trim())).filter(Boolean))];

export function parseRecipients(emails: string, numbers: string): { ok: true; value: Recipients } | { ok: false; field: "emails" | "numbers" } {
  const e = items(emails, (s) => s.toLowerCase());
  if (e.length > MAX_RECIPIENTS || e.some((x) => x.length > 254 || INVISIBLE.test(x) || !EMAIL.test(x))) return { ok: false, field: "emails" };
  const n = items(numbers, (s) => s.replace(/[ -]/g, ""));
  if (n.length > MAX_RECIPIENTS || n.some((x) => !PHONE.test(x))) return { ok: false, field: "numbers" };
  return { ok: true, value: { emails: e, whatsappNumbers: n } };
}
