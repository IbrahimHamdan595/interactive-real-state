import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ObjectId, type Db } from "mongodb";
import type { Channel, LeadDoc, Recipients } from "../lib/leads.ts";
import { withDb } from "./db.ts";
import { readRecipients } from "./recipients.ts";

export const MAX_ATTEMPTS = 10;
export const RETRY_IDLE_MS = 50_000;
export const RETRY_BATCH = 25;
export const GRAPH_VERSION = "v26.0";

export type AlertConfig = {
  resendKey: string | null; from: string; siteUrl: string;
  whatsapp: { token: string | null; phoneId: string | null; template: string; lang: string } | null;
};

export function alertConfig(env: Record<string, unknown>): AlertConfig {
  const s = (k: string) => (typeof env[k] === "string" && env[k] ? (env[k] as string) : null);
  return {
    resendKey: s("RESEND_API_KEY"),
    from: s("ALERT_FROM") ?? "",
    siteUrl: s("SITE_URL") ?? "",
    whatsapp: env.WHATSAPP_ENABLED === "1"
      ? { token: s("WHATSAPP_TOKEN"), phoneId: s("WHATSAPP_PHONE_ID"), template: s("WHATSAPP_TEMPLATE") ?? "", lang: s("WHATSAPP_TEMPLATE_LANG") ?? "" }
      : null,
  };
}

export const retryFilter = (channel: Channel, now: Date) => ({
  [`alerts.${channel}.sentAt`]: null,
  [`alerts.${channel}.attempts`]: { $lt: MAX_ATTEMPTS },
  [`alerts.${channel}.lastTryAt`]: { $lte: new Date(now.getTime() - RETRY_IDLE_MS) },
});

const unitLabel = (l: LeadDoc) => (l.unit ? `${l.unit} (${l.building})` : "No unit");
const visit = (l: LeadDoc) => (l.visitType === "onsite" ? "On-site" : "Video call");
const beirut = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", dateStyle: "medium", timeStyle: "short" });

export function emailMessage(l: LeadDoc, siteUrl: string): { subject: string; text: string } {
  const source = [l.utm.source, l.utm.medium, l.utm.campaign].filter(Boolean).join(" / ") || "Direct";
  return {
    subject: `Visit request: ${unitLabel(l)}`,
    text: [
      "New visit request",
      ...(l.verified === false ? ["Unverified: Cloudflare's bot check did not finish for this visitor."] : []), "",
      `Name: ${l.name}`, `Phone: ${l.phone}`, `Unit: ${unitLabel(l)}`, `Preferred date: ${l.preferredDate}`,
      `Visit: ${visit(l)}`, `Language: ${l.locale === "ar" ? "Arabic" : "English"}`, `Device: ${l.device}`,
      `Source: ${source}`, `Received: ${beirut.format(l.createdAt)}`, "",
      `All leads: ${siteUrl}/admin/leads`,
    ].join("\n"),
  };
}

// Meta rejects newlines and tabs in template parameters.
export const whatsappParams = (l: LeadDoc): string[] =>
  [l.name, l.phone, unitLabel(l), l.preferredDate, visit(l)].map((v) => v.replace(/\s+/g, " ").trim().slice(0, 200) || "-");

async function post(fetchFn: typeof fetch, url: string, headers: Record<string, string>, body: unknown, conflictIsSent = false): Promise<string | null> {
  try {
    const res = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok || (conflictIsSent && res.status === 409) ? null : `http-${res.status}`;
  } catch {
    return "network";
  }
}

// The key covers the whole body, so a 409 can only mean a request with this key is still in progress; a repeat returns the first response.
async function alertKey(id: string, body: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(body)));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `lead-alert/${id}/${hex.slice(0, 16)}`;
}

export async function sendChannel(channel: Channel, id: string, lead: LeadDoc, to: Recipients, cfg: AlertConfig, fetchFn: typeof fetch = fetch): Promise<string | null> {
  if (channel === "email") {
    if (!cfg.resendKey) return "config";
    if (!to.emails.length) return "no-recipients";
    const { subject, text } = emailMessage(lead, cfg.siteUrl);
    const body = { from: cfg.from, to: to.emails, subject, text };
    return post(fetchFn, "https://api.resend.com/emails",
      { Authorization: `Bearer ${cfg.resendKey}`, "Idempotency-Key": await alertKey(id, body) },
      body, true); // a 409 means a request with this key is still in progress
  }
  const w = cfg.whatsapp;
  if (!w?.token || !w.phoneId) return "config";
  if (!to.whatsappNumbers.length) return "no-recipients";
  const parameters = whatsappParams(lead).map((text) => ({ type: "text", text }));
  let first: string | null = null;
  for (const n of to.whatsappNumbers) {
    const err = await post(fetchFn, `https://graph.facebook.com/${GRAPH_VERSION}/${w.phoneId}/messages`, { Authorization: `Bearer ${w.token}` }, {
      messaging_product: "whatsapp", to: n.replace(/\D/g, ""), type: "template",
      template: { name: w.template, language: { code: w.lang }, components: [{ type: "body", parameters }] },
    });
    first ??= err;
  }
  return first;
}

// `attempt` is the number this try claimed; the 10th failure marks the lead.
async function record(db: Db, id: string, ch: Channel, attempt: number, err: string | null) {
  const set: Record<string, unknown> = err === null
    ? { [`alerts.${ch}.sentAt`]: new Date(), [`alerts.${ch}.lastError`]: null }
    : { [`alerts.${ch}.lastError`]: err, ...(attempt >= MAX_ATTEMPTS && { alertFailed: true }) };
  await db.collection("leads").updateOne({ _id: new ObjectId(id) }, { $set: set });
}

const envOf = () => getCloudflareContext().env as unknown as Record<string, unknown>;

export async function deliverNewLead(id: string): Promise<void> {
  try {
    const cfg = alertConfig(envOf());
    await withDb(async (db) => {
      const lead = await db.collection<LeadDoc>("leads").findOne({ _id: new ObjectId(id) } as never);
      if (!lead) return;
      const to = await readRecipients(db);
      for (const ch of ["email", "whatsapp"] as const) {
        const state = lead.alerts[ch];
        if (!state) continue;
        await record(db, id, ch, state.attempts, await sendChannel(ch, id, lead, to, cfg));
      }
    });
  } catch (e) {
    console.error("alerts: deliver failed", e instanceof Error ? e.name : "unknown");
  }
}

export async function retryAlerts(now: Date): Promise<{ tried: number; sent: number }> {
  const cfg = alertConfig(envOf());
  let tried = 0, sent = 0;
  await withDb(async (db) => {
    const leads = db.collection<LeadDoc>("leads");
    const to = await readRecipients(db);
    for (const ch of ["email", "whatsapp"] as const) {
      if (ch === "whatsapp" && !cfg.whatsapp) continue;
      for (const lead of await leads.find(retryFilter(ch, now) as never).limit(RETRY_BATCH).toArray()) {
        const a = lead.alerts[ch]!.attempts;
        const id = String((lead as unknown as { _id: unknown })._id);
        const claim = await leads.updateOne(
          { _id: (lead as unknown as { _id: ObjectId })._id, [`alerts.${ch}.sentAt`]: null, [`alerts.${ch}.attempts`]: a } as never,
          { $inc: { [`alerts.${ch}.attempts`]: 1 }, $set: { [`alerts.${ch}.lastTryAt`]: new Date() } },
        );
        if (claim.modifiedCount !== 1) continue;
        tried++;
        const err = await sendChannel(ch, id, lead, to, cfg);
        await record(db, id, ch, a + 1, err);
        if (err === null) sent++;
      }
    }
  });
  return { tried, sent };
}
