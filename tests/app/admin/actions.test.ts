import { beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ deny: false, calls: [] as unknown[] }));
const db = vi.hoisted(() => ({ updates: [] as unknown[][], fail: false, matched: 1 }));
const tags = vi.hoisted(() => [] as string[]);
const cat = vi.hoisted(() => ({ fail: false }));

vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  return {
    AccessDenied,
    requireStaff: async (allowed: string[]) => {
      auth.calls.push(allowed);
      if (auth.deny) throw new AccessDenied();
      return { email: "sales@x.co", role: "sales" };
    },
  };
});
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) => {
    if (db.fail) throw new Error("db down");
    return fn({ collection: () => ({ updateOne: async (...args: unknown[]) => (db.updates.push(args), { matchedCount: db.matched }) }) });
  },
}));
vi.mock("@/data", () => ({
  getCatalog: async () => {
    if (cat.fail) throw new Error("atlas down");
    return { units: [{ code: "A7A" }, { code: "B3B" }] };
  },
}));
vi.mock("next/cache", () => ({ updateTag: (t: string) => tags.push(t) }));

import { setUnitStatus } from "@/app/admin/actions";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => {
  auth.deny = false;
  auth.calls = [];
  db.updates = [];
  db.fail = false;
  db.matched = 1;
  tags.length = 0;
  cat.fail = false;
});

it("returns { ok: false } on AccessDenied, with no database call and no updateTag", async () => {
  auth.deny = true;
  await expect(setUnitStatus(null, fd({ code: "A7A", status: "reserved" }))).resolves.toEqual({ ok: false });
  expect(db.updates).toEqual([]);
  expect(tags).toEqual([]);
});

it("allows every staff role", async () => {
  await setUnitStatus(null, fd({ code: "A7A", status: "reserved" }));
  expect(auth.calls).toEqual([["owner", "sales", "editor"]]);
});

it("writes a valid update once, then updates the catalog tag once", async () => {
  await expect(setUnitStatus(null, fd({ code: "A7A", status: "reserved" }))).resolves.toEqual({ ok: true, code: "A7A", status: "reserved" });
  expect(db.updates).toEqual([[{ code: "A7A" }, { $set: { status: "reserved", updatedAt: expect.any(Date), updatedBy: "sales@x.co" } }]]);
  expect(tags).toEqual(["catalog"]);
});

it.each([
  ["an unknown code", { code: "Z9Z", status: "sold" }],
  ["an unknown status", { code: "A7A", status: "free" }],
  ["a missing field", { code: "A7A" }],
])("returns { ok: false } for %s, with no database call", async (_, input) => {
  await expect(setUnitStatus(null, fd(input))).resolves.toEqual({ ok: false });
  expect(db.updates).toEqual([]);
  expect(tags).toEqual([]);
});

it("returns { ok: false } without updateTag when the write fails", async () => {
  db.fail = true;
  await expect(setUnitStatus(null, fd({ code: "A7A", status: "reserved" }))).resolves.toEqual({ ok: false });
  expect(tags).toEqual([]);
});

it("returns { ok: false } without updateTag when the write matches no unit", async () => {
  db.matched = 0;
  await expect(setUnitStatus(null, fd({ code: "A7A", status: "reserved" }))).resolves.toEqual({ ok: false });
  expect(tags).toEqual([]);
});

it("logs one fixed message with the error name only when the write fails", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  db.fail = true;
  await setUnitStatus(null, fd({ code: "A7A", status: "reserved" }));
  expect(spy.mock.calls).toEqual([["admin: unit status write failed", "Error"]]);
  spy.mockRestore();
});

it("stays silent on AccessDenied", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  auth.deny = true;
  await setUnitStatus(null, fd({ code: "A7A", status: "reserved" }));
  expect(spy).not.toHaveBeenCalled();
  spy.mockRestore();
});

it("logs a catalog read failure by name only", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  cat.fail = true;
  await expect(setUnitStatus(null, fd({ code: "A7A", status: "reserved" }))).resolves.toEqual({ ok: false });
  expect(spy.mock.calls).toEqual([["admin: catalog read failed", "Error"]]);
  expect(db.updates).toEqual([]);
  spy.mockRestore();
});
