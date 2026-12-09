import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ count: 0, counts: [] as unknown[], inserts: [] as Record<string, unknown>[] }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) =>
    fn({
      collection: (name: string) => ({
        countDocuments: async (filter: unknown) => (db.counts.push([name, filter]), db.count),
        insertOne: async (doc: Record<string, unknown>) => (db.inserts.push(doc), { insertedId: { toHexString: () => "abc123" } }),
      }),
    }),
}));

import { hashIp, recordLead, type NewLead } from "@/server/leads";

const now = new Date("2026-12-09T10:00:00Z");
const lead: NewLead = {
  project: "sample-compound", building: "a", unit: "A-101", name: "Sam", phone: "+96170123456", preferredDate: "2026-12-20",
  visitType: "onsite", locale: "en", device: "mobile", utm: {}, ipHash: "h".repeat(64),
};

beforeEach(() => {
  db.count = 0;
  db.counts = [];
  db.inserts = [];
});

describe("hashIp", () => {
  it("is the SHA-256 hex of ip + salt", async () => {
    await expect(hashIp("1.2.3.4", "s")).resolves.toBe(createHash("sha256").update("1.2.3.4s").digest("hex"));
  });
  it("changes with the salt", async () => {
    expect(await hashIp("1.2.3.4", "t")).not.toBe(await hashIp("1.2.3.4", "s"));
  });
});

describe("recordLead", () => {
  it("inserts with the email claim under the limit", async () => {
    db.count = 4;
    await expect(recordLead(lead, now, false)).resolves.toEqual({ id: "abc123" });
    const claim = { sentAt: null, attempts: 1, lastTryAt: now, lastError: null };
    expect(db.inserts).toEqual([{ ...lead, alerts: { email: claim, whatsapp: null }, alertFailed: false, createdAt: now }]);
  });
  it("returns limited at 5 and inserts nothing", async () => {
    db.count = 5;
    await expect(recordLead(lead, now, false)).resolves.toBe("limited");
    expect(db.inserts).toHaveLength(0);
  });
  it("counts the last hour for that hash", async () => {
    await recordLead(lead, now, false);
    expect(db.counts).toEqual([["leads", { ipHash: lead.ipHash, createdAt: { $gte: new Date(now.getTime() - 3_600_000) } }]]);
  });
  it("claims whatsapp too when it is on", async () => {
    await recordLead(lead, now, true);
    const alerts = db.inserts[0].alerts as { email: unknown; whatsapp: unknown };
    expect(alerts.whatsapp).toEqual(alerts.email);
  });
});
