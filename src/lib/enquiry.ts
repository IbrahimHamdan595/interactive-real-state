export const COUNTRY_CODES = ["+961", "+971", "+966", "+974", "+965", "+33", "+1", "+44", "+61", "+49"] as const;

export type EnquiryInput = { name: string; countryCode: string; phone: string; date: string; visitType: string; unit?: string };
export type EnquiryField = "name" | "phone" | "date" | "visitType";
export type EnquiryValue = { name: string; countryCode: string; phone: string; date: string; visitType: "onsite" | "video"; unit?: string; e164: string };
export type EnquiryValidation = { ok: true; value: EnquiryValue } | { ok: false; errors: EnquiryField[] };

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// The bookable window as ISO dates: today to six months ahead (month-end clamped), in UTC calendar days.
export function dateWindow(today: Date): { min: string; max: string } {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const lastDay = new Date(Date.UTC(y, m + 7, 0)).getUTCDate();
  return { min: iso(Date.UTC(y, m, today.getUTCDate())), max: iso(Date.UTC(y, m + 6, Math.min(today.getUTCDate(), lastDay))) };
}

export function validateEnquiry(input: EnquiryInput, today: Date): EnquiryValidation {
  const errors: EnquiryField[] = [];

  const name = input.name.trim();
  // Control and bidi-override characters would let a name forge lines or reorder text in the alert.
  if (name.length < 1 || name.length > 100 || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)) errors.push("name");

  // A trunk "0" before the number (03 123 456) is dropped so the E.164 form stays dialable.
  const phone = input.phone.replace(/[\s-]/g, "").replace(/^0+/, "");
  const e164 = `${input.countryCode}${phone}`;
  if (!(COUNTRY_CODES as readonly string[]).includes(input.countryCode) || !/^\d{6,14}$/.test(phone) || !/^\+[1-9]\d{6,14}$/.test(e164)) errors.push("phone");

  const { min, max } = dateWindow(today);
  // Fixed-width ISO strings compare correctly as text; the round trip rejects 2026-02-30.
  const ms = Date.parse(input.date);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(input.date) && !Number.isNaN(ms) && iso(ms) === input.date;
  if (!real || input.date < min || input.date > max) errors.push("date");

  if (input.visitType !== "onsite" && input.visitType !== "video") errors.push("visitType");

  if (errors.length) return { ok: false, errors };
  // A malformed unit is dropped, not an error: the form shows it as fixed text, so the user can't fix it.
  const unit = input.unit && input.unit.length <= 20 && /^[A-Z0-9-]+$/.test(input.unit) ? input.unit : undefined;
  return { ok: true, value: { name, countryCode: input.countryCode, phone, date: input.date, visitType: input.visitType as "onsite" | "video", unit, e164 } };
}

// Splits a summary into runs, flagging unit codes and numbers (any token holding a digit) for left-to-right rendering.
export function splitCodes(summary: string): { text: string; ltr: boolean }[] {
  return summary
    .split(/([A-Z0-9-]*\d[A-Z0-9-]*)/)
    .map((text, i) => ({ text, ltr: i % 2 === 1 }))
    .filter((p) => p.text);
}

export type Device = "mobile" | "tablet" | "desktop";

// iPadOS in desktop mode sends a Mac user agent, so it reads as desktop.
export function deviceClass(userAgent: string): Device {
  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent) || (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent))) return "tablet";
  return /Mobi|iPhone|iPod|Android/i.test(userAgent) ? "mobile" : "desktop";
}

export const UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const;
export type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>;

export function cleanUtm(raw: unknown): Utm {
  const out: Utm = {};
  if (typeof raw !== "object" || raw === null) return out;
  for (const key of UTM_KEYS) {
    const v = (raw as Record<string, unknown>)[key];
    const t = typeof v === "string" ? v.trim() : "";
    if (t && !/\p{Cc}/u.test(t)) out[key] = t.slice(0, 100);
  }
  return out;
}

export function utmFromSearch(search: string): Utm {
  const params = new URLSearchParams(search);
  return cleanUtm(Object.fromEntries(UTM_KEYS.map((k) => [k, params.get(`utm_${k}`)])));
}
