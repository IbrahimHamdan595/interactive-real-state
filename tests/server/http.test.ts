import { describe, expect, it } from "vitest";
import { readBody, sameOrigin } from "../../src/server/http";

const req = (headers: Record<string, string>) =>
  new Request("https://site.test/api/leads", { method: "POST", headers: { host: "site.test", ...headers } });

describe("sameOrigin", () => {
  it("accepts a matching Origin", () => expect(sameOrigin(req({ origin: "https://site.test" }))).toBe(true));
  it("rejects another host", () => expect(sameOrigin(req({ origin: "https://evil.test" }))).toBe(false));
  it("rejects a missing Origin", () => expect(sameOrigin(req({}))).toBe(false));
  it("rejects Origin: null", () => expect(sameOrigin(req({ origin: "null" }))).toBe(false));
  it("rejects cross-site Sec-Fetch-Site", () =>
    expect(sameOrigin(req({ origin: "https://site.test", "sec-fetch-site": "cross-site" }))).toBe(false));
  it("accepts same-origin Sec-Fetch-Site", () =>
    expect(sameOrigin(req({ origin: "https://site.test", "sec-fetch-site": "same-origin" }))).toBe(true));
});

describe("readBody", () => {
  const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
    new Request("https://site.test/x", { method: "POST", body, headers, ...(body instanceof ReadableStream ? { duplex: "half" } : {}) } as RequestInit);

  it("returns a body at the cap", async () => {
    const s = "a".repeat(10_240);
    expect(await readBody(post(s), 10_240)).toBe(s);
  });

  it("returns null on a declared length over the cap without reading the stream", async () => {
    const r = post(new ReadableStream({ pull() {} }), { "content-length": "10241" });
    expect(await readBody(r, 10_240)).toBeNull();
    expect(r.body?.locked).toBe(false);
  });

  it("returns null when the stream exceeds the cap", async () => {
    let n = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        if (n++ < 3) c.enqueue(new Uint8Array(4096));
        else c.close();
      },
    });
    expect(await readBody(post(stream), 10_240)).toBeNull();
    expect(n).toBeLessThanOrEqual(3);
  });

  it("returns an empty string for no body", async () => {
    expect(await readBody(new Request("https://site.test/x", { method: "POST" }), 10_240)).toBe("");
  });

  it("decodes multi-byte UTF-8", async () => {
    expect(await readBody(post("مرحبا 😀"), 10_240)).toBe("مرحبا 😀");
  });
});
