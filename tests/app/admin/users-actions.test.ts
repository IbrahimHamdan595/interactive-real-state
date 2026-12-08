import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ deny: false, calls: [] as unknown[], saved: [] as unknown[][], deleted: [] as string[], removed: true }));
vi.mock("@/server/auth", () => ({
  requireStaff: async (allowed: string[]) => {
    t.calls.push(allowed);
    if (t.deny) throw new Error("AccessDenied");
    return { email: "boss@x.co", role: "owner" };
  },
}));
vi.mock("@/server/staff", () => ({
  upsertStaff: async (...a: unknown[]) => void t.saved.push(a),
  deleteStaff: async (email: string) => (t.deleted.push(email), t.removed),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { removeStaff, saveStaff } from "@/app/admin/users/actions";

const form = (email: string, role?: string) => {
  const f = new FormData();
  f.set("email", email);
  if (role) f.set("role", role);
  return f;
};

beforeEach(() => {
  t.deny = false;
  t.calls = [];
  t.saved = [];
  t.deleted = [];
  t.removed = true;
});

it("saves a role for the owner only, with updatedBy", async () => {
  await expect(saveStaff(null, form(" Sam@X.co ", "sales"))).resolves.toEqual({ ok: true, email: "sam@x.co", role: "sales" });
  expect(t.calls).toEqual([["owner"]]);
  expect(t.saved).toEqual([["sam@x.co", "sales", "boss@x.co"]]);
});

it("removes with the lower-cased email", async () => {
  await expect(removeStaff(null, form("Sam@X.co"))).resolves.toEqual({ ok: true, email: "sam@x.co" });
  expect(t.calls).toEqual([["owner"]]);
  expect(t.deleted).toEqual(["sam@x.co"]);
});

it("removing an unknown email fails", async () => {
  t.removed = false;
  await expect(removeStaff(null, form("who@x.co"))).resolves.toMatchObject({ ok: false });
});

it("makes no database call for a non-owner", async () => {
  t.deny = true;
  await expect(saveStaff(null, form("sam@x.co", "sales"))).resolves.toMatchObject({ ok: false });
  await expect(removeStaff(null, form("sam@x.co"))).resolves.toMatchObject({ ok: false });
  expect(t.saved).toEqual([]);
  expect(t.deleted).toEqual([]);
});

it.each([
  ["saveStaff", () => saveStaff(null, form("Boss@X.co", "sales"))],
  ["removeStaff", () => removeStaff(null, form(" boss@x.co "))],
])("%s refuses the owner's own email before any database call", async (_, call) => {
  await expect(call()).resolves.toEqual({ ok: false, error: "self" });
  expect(t.saved).toEqual([]);
  expect(t.deleted).toEqual([]);
});

it("writes nothing for bad input", async () => {
  await expect(saveStaff(null, form("no-at", "sales"))).resolves.toMatchObject({ ok: false });
  await expect(saveStaff(null, form("sam@x.co", "admin"))).resolves.toMatchObject({ ok: false });
  await expect(removeStaff(null, form("no-at"))).resolves.toMatchObject({ ok: false });
  expect(t.saved).toEqual([]);
  expect(t.deleted).toEqual([]);
});

it("logs a failed write by error name only", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  t.deleted = [];
  t.removed = Promise.reject(new TypeError("sam@x.co host")) as never;
  await expect(removeStaff(null, form("sam@x.co"))).resolves.toMatchObject({ ok: false });
  expect(spy.mock.calls).toEqual([["admin: staff write failed", "TypeError"]]);
  spy.mockRestore();
});
