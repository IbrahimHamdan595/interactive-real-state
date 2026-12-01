import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/server/db", () => ({ withDb: vi.fn() }));

import { withDb } from "@/server/db";
import { GET } from "@/app/api/health/db/route";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("returns ok with a latency number", async () => {
  vi.mocked(withDb).mockResolvedValue({ ok: 1 });
  const res = await GET();
  expect(res.status).toBe(200);
  const body = (await res.json()) as { ok: boolean; ms: unknown };
  expect(body.ok).toBe(true);
  expect(typeof body.ms).toBe("number");
});

it("returns 503 with no error details when the database fails", async () => {
  vi.mocked(withDb).mockRejectedValue(new Error("bad auth for user admin at cluster0.abc.mongodb.net"));
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ ok: false });
});
