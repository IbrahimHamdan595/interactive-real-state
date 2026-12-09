import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ deny: false, calls: [] as unknown[], started: 0, confirmed: 0 }));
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
vi.mock("@/server/media", () => ({
  startUploadFor: async () => (t.started++, { ok: true, key: "k", url: "u" }),
  confirmUpload: async () => (t.confirmed++, { ok: true, key: "k", width: 1, height: 1 }),
}));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: {} }) }));

import { finishUpload, startUpload } from "@/app/admin/media-actions";

beforeEach(() => {
  Object.assign(t, { deny: false, calls: [], started: 0, confirmed: 0 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("startUpload asks for owner or editor", async () => {
  await startUpload({ contentType: "image/png", size: 1, sha256: "a" });
  expect(t.calls).toEqual([["owner", "editor"]]);
  expect(t.started).toBe(1);
});

it("finishUpload asks for owner or editor", async () => {
  await finishUpload("k");
  expect(t.calls).toEqual([["owner", "editor"]]);
  expect(t.confirmed).toBe(1);
});

it("a denied caller reaches neither upload step", async () => {
  t.deny = true;
  expect(await startUpload({ contentType: "image/png", size: 1, sha256: "a" })).toEqual({ ok: false });
  expect(await finishUpload("k")).toEqual({ ok: false, error: "missing" });
  expect([t.started, t.confirmed]).toEqual([0, 0]);
});
