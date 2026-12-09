import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ deny: false as false | string, calls: [] as unknown[], updates: [] as unknown[][], matched: 1, throwWrite: false, paths: [] as string[] }));
vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  return {
    AccessDenied,
    requireStaff: async (allowed: string[]) => {
      t.calls.push(allowed);
      if (t.deny) throw new AccessDenied();
      return { email: "o@x.co", role: "owner" };
    },
  };
});
vi.mock("next/cache", () => ({ revalidatePath: (x: string) => t.paths.push(x) }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (db: unknown) => unknown) =>
    fn({
      collection: () => ({
        updateOne: async (...a: unknown[]) => {
          if (t.throwWrite) throw Object.assign(new Error("secret@x.co"), { name: "MongoError" });
          t.updates.push(a);
          return { matchedCount: t.matched };
        },
      }),
    }),
}));

import { saveAlertRecipients } from "@/app/admin/alerts-actions";

const form = (emails: string, numbers = "") => {
  const f = new FormData();
  f.set("emails", emails);
  f.set("numbers", numbers);
  return f;
};

beforeEach(() => {
  t.deny = false;
  t.calls = [];
  t.updates = [];
  t.matched = 1;
  t.throwWrite = false;
  t.paths = [];
});

it("rejects editor and sales before any parse or write", async () => {
  t.deny = "editor";
  await expect(saveAlertRecipients(null, form("a@x.co"))).rejects.toThrow();
  expect(t.calls).toEqual([["owner"]]);
  expect(t.updates).toEqual([]);
});

it("saves for the owner with one updateOne", async () => {
  await expect(saveAlertRecipients(null, form("A@x.co", "+961 3 123 456"))).resolves.toEqual({ ok: true, message: "Saved." });
  expect(t.updates).toHaveLength(1);
  const [filter, update] = t.updates[0] as [unknown, { $set: Record<string, unknown> }];
  expect(filter).toEqual({});
  expect(update.$set.alerts).toEqual({ emails: ["a@x.co"], whatsappNumbers: ["+9613123456"] });
  expect(update.$set.updatedBy).toBe("o@x.co");
  expect(update.$set.updatedAt).toBeInstanceOf(Date);
  expect(t.paths).toEqual(["/admin/compound"]);
});

it("answers the field message and writes nothing for bad input", async () => {
  await expect(saveAlertRecipients(null, form("bad"))).resolves.toEqual({ ok: false, message: "Check the email list." });
  await expect(saveAlertRecipients(null, form("", "0312"))).resolves.toEqual({ ok: false, message: "Check the WhatsApp numbers. Use the +961 format." });
  expect(t.updates).toEqual([]);
});

it("logs only the error name when the write fails", async () => {
  t.throwWrite = true;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(saveAlertRecipients(null, form("a@x.co"))).resolves.toEqual({ ok: false, message: "Not saved. Try again." });
  expect(log.mock.calls).toEqual([["alerts: recipients save failed", "MongoError"]]);
  log.mockRestore();
});

it("fails when no project row matched", async () => {
  t.matched = 0;
  await expect(saveAlertRecipients(null, form("a@x.co"))).resolves.toEqual({ ok: false, message: "Not saved. Try again." });
});
