import type { Db } from "mongodb";
import type { Recipients } from "../lib/leads.ts";

export async function readRecipients(db: Db): Promise<Recipients> {
  const p = await db.collection("projects").findOne({}, { projection: { _id: 0, alerts: 1 } });
  return { emails: p?.alerts?.emails ?? [], whatsappNumbers: p?.alerts?.whatsappNumbers ?? [] };
}
