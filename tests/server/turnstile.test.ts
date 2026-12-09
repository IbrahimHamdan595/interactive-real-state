import { describe, expect, it } from "vitest";
import { verifyTurnstile } from "../../src/server/turnstile";

const opts = { secret: "real-secret", ip: "203.0.113.9", hostname: "site.test" };

function stub(result: unknown, init: ResponseInit = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = (async (url: string, i: RequestInit) => {
    calls.push({ url, init: i });
    if (result instanceof Error) throw result;
    return new Response(JSON.stringify(result), init);
  }) as unknown as typeof fetch;
  return { fn, calls };
}

describe("verifyTurnstile", () => {
  it("accepts a matching hostname and action and posts the form", async () => {
    const { fn, calls } = stub({ success: true, hostname: "site.test", action: "lead" });
    expect(await verifyTurnstile("tok", opts, fn)).toBe(true);
    expect(calls[0].url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const body = new URLSearchParams(String(calls[0].init.body));
    expect(Object.fromEntries(body)).toEqual({ secret: "real-secret", response: "tok", remoteip: "203.0.113.9" });
  });

  it("omits remoteip without an ip", async () => {
    const { fn, calls } = stub({ success: true, hostname: "site.test", action: "lead" });
    await verifyTurnstile("tok", { ...opts, ip: null }, fn);
    expect(new URLSearchParams(String(calls[0].init.body)).has("remoteip")).toBe(false);
  });

  it("rejects a hostname mismatch", async () => {
    const { fn } = stub({ success: true, hostname: "evil.test", action: "lead" });
    expect(await verifyTurnstile("tok", opts, fn)).toBe(false);
  });

  it("rejects an action mismatch", async () => {
    const { fn } = stub({ success: true, hostname: "site.test", action: "other" });
    expect(await verifyTurnstile("tok", opts, fn)).toBe(false);
  });

  it("rejects success false", async () => {
    const { fn } = stub({ success: false, hostname: "site.test", action: "lead" });
    expect(await verifyTurnstile("tok", opts, fn)).toBe(false);
  });

  it("rejects a non-OK status", async () => {
    const { fn } = stub({ success: true, hostname: "site.test", action: "lead" }, { status: 500 });
    expect(await verifyTurnstile("tok", opts, fn)).toBe(false);
  });

  it("returns false when fetch throws", async () => {
    const { fn } = stub(new Error("boom"));
    expect(await verifyTurnstile("tok", opts, fn)).toBe(false);
  });

  it("returns false for an empty token without a fetch", async () => {
    const { fn, calls } = stub({ success: true });
    expect(await verifyTurnstile("", opts, fn)).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("returns false for a 2049-character token without a fetch", async () => {
    const { fn, calls } = stub({ success: true });
    expect(await verifyTurnstile("a".repeat(2049), opts, fn)).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("skips hostname and action checks for a test secret", async () => {
    const { fn } = stub({ success: true, hostname: "example.com" });
    expect(await verifyTurnstile("tok", { ...opts, secret: "1x0000000000000000000000000000000AA" }, fn)).toBe(true);
  });
});
