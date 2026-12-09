// Relative .ts imports: plain Node scripts import this file, and they have no "@/" alias.
import { withDb } from "./db.ts";
import type { AlertState, LeadDoc } from "../lib/leads.ts";

export const RATE_LIMIT = 5;
export const RATE_WINDOW_MS = 3_600_000;

export async function hashIp(ip: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + salt));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type NewLead = Omit<LeadDoc, "alerts" | "alertFailed" | "createdAt">;

export function recordLead(lead: NewLead, now: Date, whatsappOn: boolean): Promise<{ id: string } | "limited"> {
  return withDb(async (db) => {
    const leads = db.collection("leads");
    const recent = await leads.countDocuments({ ipHash: lead.ipHash, createdAt: { $gte: new Date(now.getTime() - RATE_WINDOW_MS) } });
    if (recent >= RATE_LIMIT) return "limited" as const;
    // The first attempt is claimed here, so the after() send owns attempt 1.
    const claim = (): AlertState => ({ sentAt: null, attempts: 1, lastTryAt: now, lastError: null });
    const doc = { ...lead, alerts: { email: claim(), whatsapp: whatsappOn ? claim() : null }, alertFailed: false, createdAt: now };
    const { insertedId } = await leads.insertOne(doc);
    return { id: insertedId.toHexString() };
  });
}
