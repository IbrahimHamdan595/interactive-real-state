import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEnquiry } from "@/components/enquiry/send";

const idle = { status: "idle" } as const;
const form = () => {
  const f = new FormData();
  const base = { name: "Rana", countryCode: "+961", phone: "70 123 456", date: "2026-12-20", visitType: "onsite", unit: "A-0703", locale: "ar", "cf-turnstile-response": "tok", message: "" };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
};
const reply = (status: number, body: unknown = {}) => vi.fn(async () => Response.json(body, { status }));
let stored: string | null;

beforeEach(() => {
  stored = JSON.stringify({ source: "fb", foo: "x" });
  vi.stubGlobal("sessionStorage", { getItem: () => stored });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sendEnquiry", () => {
  it("posts the form as JSON with the token, locale and stored utm", async () => {
    const fetch = reply(200, { unit: "A-0703", date: "2026-12-20" });
    vi.stubGlobal("fetch", fetch);
    await sendEnquiry(idle, form());
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/leads");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({
      name: "Rana",
      countryCode: "+961",
      phone: "70 123 456",
      date: "2026-12-20",
      visitType: "onsite",
      unit: "A-0703",
      locale: "ar",
      message: "",
      token: "tok",
      utm: { source: "fb" },
    });
  });

  it.each([
    [200, { unit: "A-0703", date: "2026-12-20" }, { status: "sent", unit: "A-0703", date: "2026-12-20" }],
    [400, { errors: ["phone"] }, { status: "invalid", errors: ["phone"] }],
    [400, { errors: [] }, { status: "unavailable" }],
    [403, {}, { status: "unverified" }],
    [429, {}, { status: "limited" }],
    [500, {}, { status: "unavailable" }],
  ])("maps %i %j", async (status, body, result) => {
    vi.stubGlobal("fetch", reply(status, body));
    expect(await sendEnquiry(idle, form())).toEqual(result);
  });

  it("reports unavailable when the request throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    expect(await sendEnquiry(idle, form())).toEqual({ status: "unavailable" });
  });

  it("still sends, with empty utm, when storage holds bad JSON", async () => {
    stored = "{bad json";
    const fetch = reply(200, { date: "2026-12-20" });
    vi.stubGlobal("fetch", fetch);
    await sendEnquiry(idle, form());
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).utm).toEqual({});
  });
});
