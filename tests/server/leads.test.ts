import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ count: 0, counts: [] as unknown[], inserts: [] as Record<string, unknown>[], finds: [] as unknown[] }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) =>
    fn({
      collection: (name: string) => ({
        countDocuments: async (filter: unknown) => (db.counts.push([name, filter]), db.count),
        find: (q: unknown, opts: unknown) => {
          db.finds.push(["find", q, opts]);
          const c = { sort: (x: unknown) => (db.finds.push(["sort", x]), c), limit: (n: number) => (db.finds.push(["limit", n]), c), toArray: async () => [] };
          return c;
        },
        insertOne: async (doc: Record<string, unknown>) => (db.inserts.push(doc), { insertedId: { toHexString: () => "abc123" } }),
      }),
    }),
}));

import { hashIp, leadQuery, listLeads, recordLead, type NewLead } from "@/server/leads";

const now = new Date("2026-12-09T10:00:00Z");
const lead: NewLead = {
  project: "sample-compound", building: "a", unit: "A-101", name: "Sam", phone: "+96170123456", preferredDate: "2026-12-20",
  visitType: "onsite", locale: "en", device: "mobile", utm: {}, ipHash: "h".repeat(64), verified: true,
};

beforeEach(() => {
  db.count = 0;
  db.counts = [];
  db.inserts = [];
  db.finds = [];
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
    await expect(recordLead(lead, now, false, 5)).resolves.toEqual({ id: "abc123" });
    const claim = { sentAt: null, attempts: 1, lastTryAt: now, lastError: null };
    expect(db.inserts).toEqual([{ ...lead, alerts: { email: claim, whatsapp: null }, alertFailed: false, createdAt: now }]);
  });
  it("returns limited at 5 and inserts nothing", async () => {
    db.count = 5;
    await expect(recordLead(lead, now, false, 5)).resolves.toBe("limited");
    expect(db.inserts).toHaveLength(0);
  });
  it("honours the limit it is given", async () => {
    db.count = 2;
    await expect(recordLead(lead, now, false, 2)).resolves.toBe("limited");
    await expect(recordLead(lead, now, false, 3)).resolves.toEqual({ id: "abc123" });
  });
  it("counts the last hour for that hash", async () => {
    await recordLead(lead, now, false, 5);
    expect(db.counts).toEqual([["leads", { ipHash: lead.ipHash, createdAt: { $gte: new Date(now.getTime() - 3_600_000) } }]]);
  });
  it("claims whatsapp too when it is on", async () => {
    await recordLead(lead, now, true, 5);
    const alerts = db.inserts[0].alerts as { email: unknown; whatsapp: unknown };
    expect(alerts.whatsapp).toEqual(alerts.email);
  });
});

describe("leadQuery and listLeads", () => {
  const q = { createdAt: { $gte: new Date("2026-12-01T00:00:00Z"), $lt: new Date("2026-12-10T00:00:00Z") }, unit: "A-0703" };
  it("builds UTC day bounds and equality matches", () => {
    expect(leadQuery({ from: "2026-12-01", to: "2026-12-09", unit: "A-0703" })).toEqual(q);
    expect(leadQuery({})).toEqual({});
    expect(leadQuery({ building: "a", visitType: "video" })).toEqual({ building: "a", visitType: "video" });
  });
  it("finds newest first, limited, without _id or ipHash", async () => {
    await listLeads({ from: "2026-12-01", to: "2026-12-09", unit: "A-0703" }, 100);
    expect(db.finds).toEqual([["find", q, { projection: { _id: 0, ipHash: 0 } }], ["sort", { createdAt: -1 }], ["limit", 100]]);
  });
});
