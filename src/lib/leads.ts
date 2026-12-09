export type Channel = "email" | "whatsapp";
export type AlertState = { sentAt: Date | null; attempts: number; lastTryAt: Date; lastError: string | null };
export type LeadDoc = {
  project: string; building: string | null; unit: string | null;
  name: string; phone: string; preferredDate: string; visitType: "onsite" | "video";
  locale: "en" | "ar"; device: "mobile" | "tablet" | "desktop";
  utm: Partial<Record<"source" | "medium" | "campaign" | "term" | "content", string>>;
  ipHash: string;
  alerts: { email: AlertState; whatsapp: AlertState | null }; // null: the channel was off at insert, never retried
  alertFailed: boolean;
  verified: boolean; // false: no Turnstile token. Older documents have no field and count as verified
  createdAt: Date;
};
export type LeadRow = Omit<LeadDoc, "ipHash">;
export type Recipients = { emails: string[]; whatsappNumbers: string[] };

export type LeadFilter = { from?: string; to?: string; building?: string; unit?: string; visitType?: "onsite" | "video" };

const realDate = (v: string) => {
  const ms = Date.parse(`${v}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(v);
};

export function parseLeadFilter(params: Record<string, string | string[] | undefined>): LeadFilter {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const f: LeadFilter = {};
  const from = one("from");
  const to = one("to");
  const building = one("building");
  const unit = one("unit")?.toUpperCase();
  const visit = one("visit");
  if (from && realDate(from)) f.from = from;
  if (to && realDate(to)) f.to = to;
  if (building && /^[a-z0-9-]{1,40}$/.test(building)) f.building = building;
  if (unit && /^[A-Z0-9-]{1,20}$/.test(unit)) f.unit = unit;
  if (visit === "onsite" || visit === "video") f.visitType = visit;
  return f;
}

export function alertLabel(s: AlertState | null): string {
  if (!s) return "Off";
  if (s.sentAt) return "Sent";
  if (s.attempts >= 10) return "Failed";
  return `Pending (${s.attempts} ${s.attempts === 1 ? "try" : "tries"})`;
}

// A leading = + - @ tab or CR would run as a formula in a spreadsheet; raw is for validated values only.
export function csvCell(value: string, raw = false): string {
  const v = !raw && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${v.replaceAll('"', '""')}"`;
}

const HEADER = "received_utc,name,phone,building,unit,preferred_date,visit_type,locale,device,utm_source,utm_medium,utm_campaign,utm_term,utm_content,email_alert,whatsapp_alert,verified";

export function leadsCsv(rows: LeadRow[]): string {
  const lines = rows.map((r) =>
    [
      csvCell(r.createdAt.toISOString()),
      csvCell(r.name),
      csvCell(r.phone, true),
      csvCell(r.building ?? ""),
      csvCell(r.unit ?? ""),
      csvCell(r.preferredDate),
      csvCell(r.visitType),
      csvCell(r.locale),
      csvCell(r.device),
      ...(["source", "medium", "campaign", "term", "content"] as const).map((k) => csvCell(r.utm[k] ?? "")),
      csvCell(alertLabel(r.alerts.email)),
      csvCell(alertLabel(r.alerts.whatsapp)),
      csvCell(r.verified === false ? "no" : "yes"),
    ].join(","),
  );
  return `﻿${[HEADER, ...lines].join("\r\n")}\r\n`;
}
