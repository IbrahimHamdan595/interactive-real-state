import { beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ deny: false, down: false, calls: [] as unknown[] }));
const client = vi.hoisted(() => ({ pinged: 0, closed: 0, fail: false }));

vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  class AdminUnavailable extends Error {}
  return {
    AccessDenied,
    AdminUnavailable,
    requireStaff: async (allowed: string[]) => {
      auth.calls.push(allowed);
      if (auth.deny) throw new AccessDenied();
      if (auth.down) throw new AdminUnavailable();
      return { email: "owner@x.co", role: "owner" };
    },
  };
});
vi.mock("@/server/db", () => ({
  connectClient: async () => ({
    db: () => ({ command: async () => { if (client.fail) throw new Error("getaddrinfo ENOTFOUND cluster0.ab12c.mongodb.net"); client.pinged++; return { ok: 1 }; } }),
    close: async () => {
      client.closed++;
    },
  }),
  withDb: async (fn: (db: unknown) => Promise<unknown>, open: (uri: string) => Promise<{ db(n: string): unknown; close(): Promise<void> }>) => {
    const c = await open("mongodb://test");
    try {
      return await fn(c.db("compound-dev"));
    } finally {
      await c.close();
    }
  },
}));

import { GET } from "@/app/api/admin/health/db/route";

beforeEach(() => {
  auth.deny = false;
  auth.down = false;
  auth.calls = [];
  client.pinged = 0;
  client.closed = 0;
  client.fail = false;
});

it("returns 403 with exactly { ok: false } when access is denied, without touching the database", async () => {
  auth.deny = true;
  const res = await GET();
  expect(res.status).toBe(403);
  expect(await res.json()).toEqual({ ok: false });
  expect(client.pinged).toBe(0);
});

it("returns 503 with exactly { ok: false } when the users lookup is unavailable", async () => {
  auth.down = true;
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ ok: false });
  expect(client.pinged).toBe(0);
});

it("requires the owner role", async () => {
  await GET();
  expect(auth.calls).toEqual([["owner"]]);
});

it("pings the database and returns five numeric timings for staff", async () => {
  const res = await GET();
  expect(res.status).toBe(200);
  const body = (await res.json()) as Record<string, unknown>;
  expect(Object.keys(body).sort()).toEqual(["closeMs", "connectMs", "ms", "ok", "opMs"]);
  expect(body.ok).toBe(true);
  for (const k of ["ms", "connectMs", "opMs", "closeMs"]) expect(typeof body[k]).toBe("number");
  expect(client.pinged).toBe(1);
  expect(client.closed).toBe(1);
});

it("returns 503 and logs only a fixed message and the error name when the ping fails", async () => {
  client.fail = true;
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ ok: false });
  expect(spy).toHaveBeenCalledWith("health: db ping failed", "Error");
  expect(JSON.stringify(spy.mock.calls)).not.toContain("mongodb.net");
  spy.mockRestore();
});
