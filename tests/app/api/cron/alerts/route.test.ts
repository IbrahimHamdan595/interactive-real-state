import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ env: {} as Record<string, string>, retry: vi.fn() }));

vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: h.env }) }));
vi.mock("@/server/notify", () => ({ retryAlerts: h.retry }));

import { POST } from "@/app/api/cron/alerts/route";

const req = (authorization?: string) =>
  new Request("https://site.test/api/cron/alerts", { method: "POST", headers: authorization ? { authorization } : {} });

beforeEach(() => {
  h.env = { CRON_SECRET: "s3cret" };
  h.retry.mockReset().mockResolvedValue({ tried: 2, sent: 1 });
});
afterEach(() => vi.restoreAllMocks());

it("no CRON_SECRET is 503", async () => {
  h.env = {};
  expect((await POST(req("Bearer x"))).status).toBe(503);
  expect(h.retry).not.toHaveBeenCalled();
});

it("no header is 404", async () => {
  expect((await POST(req())).status).toBe(404);
  expect(h.retry).not.toHaveBeenCalled();
});

it("a wrong bearer is 404 and retries nothing", async () => {
  expect((await POST(req("Bearer nope"))).status).toBe(404);
  expect(h.retry).not.toHaveBeenCalled();
});

it("the right bearer is 200 with the counts", async () => {
  const res = await POST(req("Bearer s3cret"));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ tried: 2, sent: 1 });
  expect(h.retry).toHaveBeenCalledWith(expect.any(Date));
});

it("a throw is 503 and logs only the error name", async () => {
  h.retry.mockRejectedValue(new Error("secret detail"));
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await POST(req("Bearer s3cret"))).status).toBe(503);
  expect(spy.mock.calls).toEqual([["alerts: retry failed", "Error"]]);
});
