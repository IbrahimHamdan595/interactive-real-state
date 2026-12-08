import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";

const t = vi.hoisted(() => ({ deny: false, calls: [] as unknown[], assigned: [] as unknown[][], outlined: [] as unknown[][], tags: [] as string[], result: { ok: true } as unknown }));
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
vi.mock("@/server/content", () => ({
  assignImage: async (...a: unknown[]) => (t.assigned.push(a), t.result),
  updateBuildingOutlines: async (...a: unknown[]) => (t.outlined.push(a), t.result),
}));
vi.mock("@/data", () => ({ getCatalog: async () => ({ project, buildings, unitTypes, units }) }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: { MEDIA_PREFIX: "dev/sample-compound" } }) }));
vi.mock("next/cache", () => ({ updateTag: (x: string) => t.tags.push(x) }));

import { saveBuildingOutlines, setImage } from "@/app/admin/content-actions";

const key = `dev/sample-compound/${"a".repeat(64)}.jpg`;

beforeEach(() => {
  t.deny = false;
  t.calls = [];
  t.assigned = [];
  t.outlined = [];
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

describe("saveBuildingOutlines", () => {
  // The mock aerial is 3840 × 2160 and its buildings are a, b and c.
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];

  it("checks owner and editor, writes the parsed outlines, then updates the tag once", async () => {
    await expect(saveBuildingOutlines([{ id: "a", points: tri }, { id: "b", points: [] }])).resolves.toEqual({ ok: true });
    expect(t.calls).toEqual([["owner", "editor"]]);
    expect(t.outlined).toEqual([[[{ id: "a", d: "M 0 0 L 10 0 L 10 10 Z" }, { id: "b", d: "" }], "ed@x.co"]]);
    expect(t.tags).toEqual(["catalog"]);
  });

  it("writes nothing on AccessDenied", async () => {
    t.deny = true;
    await expect(saveBuildingOutlines([{ id: "a", points: tri }])).resolves.toEqual({ ok: false });
    expect(t.outlined).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it.each([
    ["an unknown building", [{ id: "zzz", points: tri }]],
    ["a point outside the aerial", [{ id: "a", points: [...tri.slice(0, 2), { x: 3841, y: 0 }] }]],
    ["an open outline", [{ id: "a", points: tri.slice(0, 2) }]],
    ["not a list", { id: "a", points: tri }],
  ])("writes nothing for %s", async (_, shapes) => {
    await expect(saveBuildingOutlines(shapes)).resolves.toEqual({ ok: false });
    expect(t.outlined).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it("updates no tag when the write fails, and logs a throw by name only", async () => {
    t.result = { ok: false };
    await expect(saveBuildingOutlines([])).resolves.toEqual({ ok: false });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    t.result = Promise.reject(new TypeError("secret host"));
    await expect(saveBuildingOutlines([])).resolves.toEqual({ ok: false });
    expect(spy.mock.calls).toEqual([["admin: outline write failed", "TypeError"]]);
    expect(t.tags).toEqual([]);
    spy.mockRestore();
  });
});
