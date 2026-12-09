import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ deny: false, down: false, fail: false, calls: [] as unknown[] }));
vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  class AdminUnavailable extends Error {}
  return {
    AccessDenied,
    AdminUnavailable,
    requireStaff: async (roles: string[]) => {
      t.calls.push(roles);
      if (t.deny) throw new AccessDenied();
      if (t.down) throw new AdminUnavailable();
      return { email: "s@x.co", role: "sales" };
    },
  };
});
vi.mock("@/server/leads", () => ({
  listLeads: async (f: unknown, limit: number) => {
    t.calls.push([f, limit]);
    if (t.fail) throw new Error("boom");
    return [];
  },
}));

import { GET } from "@/app/admin/leads/csv/route";

const req = (q = "") => new Request(`http://localhost/admin/leads/csv${q}`);
beforeEach(() => Object.assign(t, { deny: false, down: false, fail: false, calls: [] }));

it("is 404 for an editor, before any read", async () => {
  t.deny = true;
  expect((await GET(req())).status).toBe(404);
  expect(t.calls).toEqual([["owner", "sales"]]);
});
it("is 503 when the staff lookup is down", async () => {
  t.down = true;
  expect((await GET(req())).status).toBe(503);
});
it("is 503 on a database error", async () => {
  t.fail = true;
  expect((await GET(req())).status).toBe(503);
});
it("serves the CSV to sales with the filter and the 10,000 cap", async () => {
  const res = await GET(req("?unit=a-1&visit=video"));
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="leads-\d{4}-\d{2}-\d{2}\.csv"$/);
  // text() strips the BOM, so read the bytes.
  const bytes = new Uint8Array(await res.arrayBuffer());
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes)).toContain("received_utc,name,phone");
  expect(t.calls[1]).toEqual([{ unit: "A-1", visitType: "video" }, 10_000]);
});
