import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ calls: [] as unknown[][], deleted: 1 }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) =>
    fn({
      collection: (name: string) => ({
        find: (...a: unknown[]) => (db.calls.push(["find", name, ...a]), { sort: (...s: unknown[]) => (db.calls.push(["sort", ...s]), { toArray: async () => [{ email: "a@x.co", role: "owner" }] }) }),
        updateOne: async (...a: unknown[]) => (db.calls.push(["updateOne", name, ...a]), {}),
        deleteOne: async (...a: unknown[]) => (db.calls.push(["deleteOne", name, ...a]), { deletedCount: db.deleted }),
      }),
    }),
}));

import { deleteStaff, listStaff, upsertStaff } from "@/server/staff";

beforeEach(() => {
  db.calls = [];
  db.deleted = 1;
});

it("lists email and role only, sorted by email", async () => {
  await expect(listStaff()).resolves.toEqual([{ email: "a@x.co", role: "owner" }]);
  expect(db.calls).toEqual([["find", "users", {}, { projection: { _id: 0, email: 1, role: 1 } }], ["sort", { email: 1 }]]);
});

it("upserts the role with who changed it and when", async () => {
  await upsertStaff("sam@x.co", "sales", "boss@x.co");
  expect(db.calls).toEqual([["updateOne", "users", { email: "sam@x.co" }, { $set: { email: "sam@x.co", role: "sales", updatedAt: expect.any(Date), updatedBy: "boss@x.co" } }, { upsert: true }]]);
});

it("deletes by email and reports whether a row went", async () => {
  await expect(deleteStaff("sam@x.co")).resolves.toBe(true);
  expect(db.calls).toEqual([["deleteOne", "users", { email: "sam@x.co" }]]);
  db.deleted = 0;
  await expect(deleteStaff("sam@x.co")).resolves.toBe(false);
});
