import { beforeEach, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";

const t = vi.hoisted(() => ({ deny: false, calls: [] as unknown[], assigned: [] as unknown[][], tags: [] as string[], result: { ok: true } as unknown }));
vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  return {
    AccessDenied,
    requireStaff: async (allowed: string[]) => {
      t.calls.push(allowed);
      if (t.deny) throw new AccessDenied();
      return { email: "ed@x.co", role: "editor" };
    },
  };
});
vi.mock("@/server/content", () => ({ assignImage: async (...a: unknown[]) => (t.assigned.push(a), t.result) }));
vi.mock("@/data", () => ({ getCatalog: async () => ({ project, buildings, unitTypes, units }) }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: { MEDIA_PREFIX: "dev/sample-compound" } }) }));
vi.mock("next/cache", () => ({ updateTag: (x: string) => t.tags.push(x) }));

import { setImage } from "@/app/admin/content-actions";

const key = `dev/sample-compound/${"a".repeat(64)}.jpg`;

beforeEach(() => {
  t.deny = false;
  t.calls = [];
  t.assigned = [];
  t.tags = [];
  t.result = { ok: true };
});

it("checks owner and editor, assigns, then updates the tag once", async () => {
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: true });
  expect(t.calls).toEqual([["owner", "editor"]]);
  expect(t.assigned).toEqual([[{ kind: "aerial" }, key, "ed@x.co"]]);
  expect(t.tags).toEqual(["catalog"]);
});

it("writes nothing and updates no tag on AccessDenied", async () => {
  t.deny = true;
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: false });
  expect(t.assigned).toEqual([]);
  expect(t.tags).toEqual([]);
});

it.each([
  ["a slot not in the catalog", { kind: "tower", building: "zzz" }, key],
  ["a malformed slot", { kind: "nope" }, key],
  ["a key outside the prefix", { kind: "aerial" }, `other/${"a".repeat(64)}.jpg`],
  ["a traversal key", { kind: "aerial" }, `dev/sample-compound/../${"a".repeat(64)}.jpg`],
])("does not assign for %s", async (_, slot, k) => {
  await expect(setImage(slot as never, k)).resolves.toEqual({ ok: false });
  expect(t.assigned).toEqual([]);
  expect(t.tags).toEqual([]);
});

it("updates no tag when the write fails", async () => {
  t.result = { ok: false };
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: false });
  expect(t.tags).toEqual([]);
});

it("logs a thrown write by error name only", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  t.result = Promise.reject(new TypeError("secret host"));
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: false });
  expect(spy.mock.calls).toEqual([["admin: image write failed", "TypeError"]]);
  expect(t.tags).toEqual([]);
  spy.mockRestore();
});
