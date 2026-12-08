import { beforeEach, expect, it, vi } from "vitest";

const sha = "a".repeat(64), prefix = "dev/sample-compound", key = `${prefix}/${sha}.png`;
const h = vi.hoisted(() => ({ get: vi.fn(), transform: vi.fn(), output: vi.fn(), fail: false, missing: false }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({
    env: {
      MEDIA_PREFIX: "dev/sample-compound",
      MEDIA: { get: async (k: string) => (h.get(k), h.missing ? null : { body: "BODY" }) },
      IMAGES: {
        input: () => ({
          transform: (t: unknown) => (h.transform(t), { output: (o: unknown) => (h.output(o), h.fail ? Promise.reject(new Error("boom")) : Promise.resolve({ response: () => new Response("IMG", { headers: { "content-type": (o as { format: string }).format } }) })) }),
        }),
      },
    },
  }),
}));
import { GET } from "../../../src/app/media/[...key]/route";

const call = (k: string, w: string, accept: string | null = "image/avif,image/webp") =>
  GET(new Request(`http://x/media/${k}?w=${w}`, { headers: accept ? { accept } : {} }), { params: Promise.resolve({ key: k.split("/") }) } as never);

beforeEach(() => { h.get.mockClear(); h.transform.mockClear(); h.output.mockClear(); h.fail = false; h.missing = false; });

it.each([["width 500", key, "500"], ["a key outside the prefix", `other/x/${sha}.png`, "960"], ["a traversal key", `${prefix}/../${sha}.png`, "960"]])("404 for %s without a bucket call", async (_n, k, w) => {
  expect((await call(k, w)).status).toBe(404);
  expect(h.get).not.toHaveBeenCalled();
});
it("404 for a missing object", async () => {
  h.missing = true;
  expect((await call(key, "960")).status).toBe(404);
});
it("transforms at 960 to AVIF when accepted, with immutable cache headers", async () => {
  const r = await call(key, "960");
  expect(r.status).toBe(200);
  expect(h.transform).toHaveBeenCalledWith({ width: 960, fit: "scale-down" });
  expect(h.output).toHaveBeenCalledWith({ format: "image/avif", quality: 75 });
  expect(r.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(r.headers.get("vary")).toBe("Accept");
});
it("serves WebP at 1920", async () => {
  await call(key, "1920");
  expect(h.output).toHaveBeenCalledWith({ format: "image/webp", quality: 75 });
});
it("502 with an empty body when the transform fails", async () => {
  h.fail = true;
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const r = await call(key, "960");
  expect(r.status).toBe(502);
  expect(await r.text()).toBe("");
  expect(spy).toHaveBeenCalledWith("media: transform failed", "Error");
  spy.mockRestore();
});
