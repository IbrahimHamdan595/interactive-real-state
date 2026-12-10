// Relative .ts imports: plain Node scripts import this file, and they have no "@/" alias.
import { withDb } from "./db.ts";
import type { AlertState, LeadDoc, LeadFilter, LeadRow } from "../lib/leads.ts";

export const RATE_LIMIT = 5;
export const UNVERIFIED_LIMIT = 2;
export const RATE_WINDOW_MS = 3_600_000;

// One IPv6 /64 is one visitor: a single subscriber holds the whole range and can send from any address in it.
export function ipKey(ip: string): string {
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1);
  if (!ip.includes(":")) return ip;
  const halves = ip.split("::");
  if (halves.length > 2) return ip;
  const [head, tail] = halves.map((h) => (h ? h.split(":") : []));
  const gap = 8 - head.length - (tail?.length ?? 0);
  if (halves.length === 2 ? gap < 1 : gap !== 0) return ip;
  const groups = [...head, ...Array<string>(halves.length === 2 ? gap : 0).fill("0"), ...(tail ?? [])];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return ip;
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":") + "::/64";
}

export async function hashIp(ip: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ipKey(ip) + salt));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type NewLead = Omit<LeadDoc, "alerts" | "alertFailed" | "createdAt">;

export function recordLead(lead: NewLead, now: Date, whatsappOn: boolean, limit: number): Promise<{ id: string } | "limited"> {
  return withDb(async (db) => {
    const leads = db.collection("leads");
    const recent = await leads.countDocuments({ ipHash: lead.ipHash, createdAt: { $gte: new Date(now.getTime() - RATE_WINDOW_MS) } });
    if (recent >= limit) return "limited" as const;
    // The first attempt is claimed here, so the after() send owns attempt 1.
    const claim = (): AlertState => ({ sentAt: null, attempts: 1, lastTryAt: now, lastError: null });
    const doc = { ...lead, alerts: { email: claim(), whatsapp: whatsappOn ? claim() : null }, alertFailed: false, createdAt: now };
    const { insertedId } = await leads.insertOne(doc);
    return { id: insertedId.toHexString() };
  });
}

// shortcut: UTC calendar days (Beirut is UTC+2/+3), switch to Beirut midnights if sales filter by day
const dayStart = (d: string) => new Date(`${d}T00:00:00Z`);

export function leadQuery(f: LeadFilter): Record<string, unknown> {
  const q: Record<string, unknown> = {};
  const createdAt: Record<string, Date> = {};
  if (f.from) createdAt.$gte = dayStart(f.from);
  if (f.to) createdAt.$lt = new Date(dayStart(f.to).getTime() + 86_400_000);
  if (f.from || f.to) q.createdAt = createdAt;
  if (f.building) q.building = f.building;
  if (f.unit) q.unit = f.unit;
  if (f.visitType) q.visitType = f.visitType;
  return q;
}

export function listLeads(f: LeadFilter, limit: number): Promise<LeadRow[]> {
  return withDb((db) =>
    db.collection<LeadRow>("leads").find(leadQuery(f), { projection: { _id: 0, ipHash: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray(),
  ) as Promise<LeadRow[]>;
}
