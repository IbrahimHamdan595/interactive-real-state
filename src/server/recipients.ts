import { withDb } from "./db.ts";
import type { Db } from "mongodb";
import type { Recipients } from "../lib/leads.ts";

export async function readRecipients(db: Db): Promise<Recipients> {
  const p = await db.collection("projects").findOne({}, { projection: { _id: 0, alerts: 1 } });
  return { emails: p?.alerts?.emails ?? [], whatsappNumbers: p?.alerts?.whatsappNumbers ?? [] };
}

export const writeRecipients = (r: Recipients, by: string): Promise<boolean> =>
  withDb(async (db) => (await db.collection("projects").updateOne({}, { $set: { alerts: r, updatedAt: new Date(), updatedBy: by } })).matchedCount === 1);
