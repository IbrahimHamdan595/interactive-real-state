import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  env: {} as Record<string, string>,
  turnstile: vi.fn(),
  record: vi.fn(),
  deliver: vi.fn(),
  afters: [] as (() => unknown)[],
}));

vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: h.env }) }));
vi.mock("@/server/turnstile", () => ({ verifyTurnstile: h.turnstile }));
vi.mock("@/server/leads", async (orig) => ({ ...(await orig<typeof import("@/server/leads")>()), recordLead: h.record }));
vi.mock("@/server/notify", async (orig) => ({ ...(await orig<typeof import("@/server/notify")>()), deliverNewLead: h.deliver }));
vi.mock("@/data", () => ({
  getProject: async () => ({ slug: "cedar-heights" }),
  getUnit: async (code: string) => (code === "A-0703" ? { code: "A-0703", building: "a" } : undefined),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (fn: () => unknown) => h.afters.push(fn) }));

import { POST } from "@/app/api/leads/route";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const good = { name: "Rita", countryCode: "+961", phone: "03 123 456", date, visitType: "onsite", unit: "A-0703", locale: "ar", token: "tok", utm: { source: "ig" } };

const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://site.test/api/leads", {
    method: "POST",
    headers: { origin: "https://site.test", host: "site.test", "content-type": "application/json", "user-agent": IPHONE, "cf-connecting-ip": "203.0.113.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  h.env = { TURNSTILE_SECRET: "s", IP_HASH_SALT: "salt" };
  h.turnstile.mockReset().mockResolvedValue(true);
  h.record.mockReset().mockResolvedValue({ id: "L1" });
  h.deliver.mockReset();
  h.afters = [];
});

const untouched = () => {
  expect(h.turnstile).not.toHaveBeenCalled();
  expect(h.record).not.toHaveBeenCalled();
};

it("a cross-site POST is 403 and reads nothing", async () => {
  const res = await POST(req(good, { origin: "https://evil.test" }));
  expect(res.status).toBe(403);
  expect(await res.json()).toEqual({});
  untouched();
});

it("an 11 KB body is 413 before Turnstile", async () => {
  const res = await POST(req({ ...good, name: "x".repeat(11_000) }));
  expect(res.status).toBe(413);
  expect(await res.json()).toEqual({});
  untouched();
});

it("malformed JSON is 400 with no errors", async () => {
  for (const body of ["{nope", "[1]", "null"]) {
    const res = await POST(req(body));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ errors: [] });
  }
  untouched();
});

it("a body stream that errors is 400 with no errors", async () => {
  const body = new ReadableStream({ start: (c) => c.error(new Error("boom")) });
  const r = new Request("https://site.test/api/leads", { method: "POST", headers: { origin: "https://site.test", host: "site.test" }, body, duplex: "half" } as RequestInit);
  const res = await POST(r);
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ errors: [] });
  untouched();
});

it("invalid fields are 400 and the token is not spent", async () => {
  const res = await POST(req({ ...good, phone: "12" }));
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ errors: ["phone"] });
  untouched();
});

it("missing IP_HASH_SALT is 503 and stores nothing", async () => {
  delete h.env.IP_HASH_SALT;
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await POST(req(good));
  expect(res.status).toBe(503);
  expect(spy.mock.calls).toEqual([["leads: config missing"]]);
  spy.mockRestore();
  untouched();
});

it("a failed bot check is 403 and stores nothing", async () => {
  h.turnstile.mockResolvedValue(false);
  const res = await POST(req(good));
  expect(res.status).toBe(403);
  expect(h.record).not.toHaveBeenCalled();
  expect(h.turnstile).toHaveBeenCalledWith("tok", { secret: "s", ip: "203.0.113.9", hostname: "site.test" });
});

it("a limited IP is 429 and schedules no alert", async () => {
  h.record.mockResolvedValue("limited");
  const res = await POST(req(good));
  expect(res.status).toBe(429);
  expect(h.afters).toHaveLength(0);
});

it("success stores the resolved unit and schedules the alert", async () => {
  const res = await POST(req(good, { host: "site.test:8787", origin: "https://site.test:8787" }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ unit: "A-0703", date });
  expect(h.turnstile.mock.calls[0][1].hostname).toBe("site.test");
  const [lead, , whatsappOn] = h.record.mock.calls[0];
  expect(lead).toMatchObject({ project: "cedar-heights", building: "a", unit: "A-0703", name: "Rita", phone: "+9613123456", preferredDate: date, visitType: "onsite", locale: "ar", device: "mobile", utm: { source: "ig" } });
  expect(lead.ipHash).toMatch(/^[0-9a-f]{64}$/);
  expect(Object.values(lead)).not.toContain("203.0.113.9");
  expect(whatsappOn).toBe(false);
  expect(h.afters).toHaveLength(1);
  await h.afters[0]();
  expect(h.deliver).toHaveBeenCalledWith("L1");
});

it("an unknown unit code is stored as null", async () => {
  const res = await POST(req({ ...good, unit: "Z-9999", locale: "fr" }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ date });
  expect(h.record.mock.calls[0][0]).toMatchObject({ unit: null, building: null, locale: "en" });
});

it("a store failure is 503 and logs the error name only", async () => {
  h.record.mockRejectedValue(new Error("getaddrinfo cluster0.mongodb.net"));
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await POST(req(good));
  expect(res.status).toBe(503);
  expect(spy.mock.calls).toEqual([["leads: store failed", "Error"]]);
  spy.mockRestore();
  expect(h.afters).toHaveLength(0);
});
