import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_UPLOAD_BYTES, hexToBase64 } from "../../src/lib/media";

const dbm = vi.hoisted(() => ({ updateOne: vi.fn(async () => ({})), known: null as null | { width: number; height: number }, sequence: null as null | ({ width: number; height: number } | null)[] }));
vi.mock("../../src/server/db.ts", () => ({
  withDb: async (fn: (db: unknown) => Promise<unknown>) => fn({ collection: () => ({ updateOne: dbm.updateOne, findOne: async () => (dbm.sequence ? dbm.sequence.shift() ?? null : dbm.known) }) }),
}));
import { confirmUpload, presignPut, startUploadFor, type MediaEnv } from "../../src/server/media";

const sha = "a".repeat(64), prefix = "dev/sample-compound";
const key = `${prefix}/${sha}.jpg`;
const b64 = hexToBase64(sha);
const buf = (b64s: string) => Uint8Array.from(atob(b64s), (c) => c.charCodeAt(0)).buffer;

it("presigns a 5-minute PUT that pins the type and the checksum", async () => {
  const url = new URL(await presignPut({ accountId: "acc", bucket: "b", key, contentType: "image/jpeg", checksum: b64, accessKeyId: "AKID", secretAccessKey: "s" }));
  expect(url.origin).toBe("https://acc.r2.cloudflarestorage.com");
  expect(url.pathname).toBe(`/b/${key}`);
  expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
  expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-type;host;x-amz-checksum-sha256");
});

function env(over: Partial<MediaEnv> = {}, head: unknown = undefined, info: unknown = { format: "image/jpeg", width: 3840, height: 2160 }) {
  const calls = { head: vi.fn(), get: vi.fn(), delete: vi.fn() };
  const object = head === undefined ? { size: 5_000_000, httpMetadata: { contentType: "image/jpeg" }, checksums: { sha256: buf(b64) } } : head;
  const e = {
    MEDIA: {
      head: async (k: string) => (calls.head(k), object),
      get: async (k: string) => (calls.get(k), { body: "BODY" }),
      delete: async (k: string) => calls.delete(k),
    },
    IMAGES: { info: async () => { if (info instanceof Error) throw info; return info; } },
    MEDIA_PREFIX: prefix, MEDIA_BUCKET: "b", R2_ACCOUNT_ID: "acc", R2_ACCESS_KEY_ID: "AKID", R2_SECRET_ACCESS_KEY: "s",
    ...over,
  } as unknown as MediaEnv;
  return { e, calls };
}

describe("startUploadFor", () => {
  const ok = { contentType: "image/png", size: 1000, sha256: sha };
  it("returns the key and a presigned url", async () => {
    const r = await startUploadFor(ok, env().e);
    expect(r).toMatchObject({ ok: true, key: `${prefix}/${sha}.png` });
  });
  it.each([
    ["a GIF", { ...ok, contentType: "image/gif" }],
    ["size 0", { ...ok, size: 0 }],
    ["too big", { ...ok, size: MAX_UPLOAD_BYTES + 1 }],
    ["upper-case hash", { ...ok, sha256: sha.toUpperCase() }],
    ["short hash", { ...ok, sha256: "a".repeat(63) }],
    ["not an object", null],
  ])("refuses %s", async (_n, input) => expect(await startUploadFor(input, env().e)).toEqual({ ok: false }));
  it("refuses when signing keys are missing", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await startUploadFor(ok, env({ R2_SECRET_ACCESS_KEY: undefined }).e)).toEqual({ ok: false });
    expect(spy).toHaveBeenCalledWith("media: R2 signing keys are not set");
    spy.mockRestore();
  });
});

describe("confirmUpload", () => {
  beforeEach(() => { dbm.updateOne.mockClear(); dbm.known = null; dbm.sequence = null; });
  it("accepts a matching image and upserts once", async () => {
    const { e, calls } = env();
    expect(await confirmUpload(key, "ed@x.co", e)).toEqual({ ok: true, key, width: 3840, height: 2160 });
    expect(dbm.updateOne).toHaveBeenCalledTimes(1);
    expect(dbm.updateOne).toHaveBeenCalledWith(
      { key },
      { $setOnInsert: { key, contentType: "image/jpeg", width: 3840, height: 2160, size: 5_000_000, uploadedBy: "ed@x.co", createdAt: expect.any(Date) } },
      { upsert: true },
    );
    expect(calls.delete).not.toHaveBeenCalled();
  });

  const obj = (o: object) => ({ size: 5_000_000, httpMetadata: { contentType: "image/jpeg" }, checksums: { sha256: buf(b64) }, ...o });
  it.each([
    ["head null", null, undefined, "missing", false, key],
    ["20 MB + 1", obj({ size: MAX_UPLOAD_BYTES + 1 }), undefined, "too-large", true, key],
    [".png key with stored jpeg", undefined, undefined, "not-an-image", true, `${prefix}/${sha}.png`],
    ["no checksum", obj({ checksums: {} }), undefined, "checksum", true, key],
    ["checksum mismatch", obj({ checksums: { sha256: buf(hexToBase64("b".repeat(64))) } }), undefined, "checksum", true, key],
    ["info throws", undefined, new Error("x"), "not-an-image", true, key],
    ["info gif", undefined, { format: "image/gif", width: 3840, height: 2160 }, "not-an-image", true, key],
    ["width 1919", undefined, { format: "image/jpeg", width: 1919, height: 1000 }, "too-small", true, key],
    ["height 12001", undefined, { format: "image/jpeg", width: 3840, height: 12001 }, "too-large", true, key],
    ["width 12001", undefined, { format: "image/jpeg", width: 12001, height: 3000 }, "too-large", true, key],
  ] as const)("rejects %s", async (_n, head, info, error, deleted, k) => {
    const { e, calls } = env({}, head as unknown, info as unknown);
    expect(await confirmUpload(k, "ed@x.co", e)).toEqual({ ok: false, error });
    expect(calls.delete).toHaveBeenCalledTimes(deleted ? 1 : 0);
    expect(dbm.updateOne).not.toHaveBeenCalled();
  });

  it("returns an already-confirmed key from the media document with no bucket call or write", async () => {
    dbm.known = { width: 3840, height: 2160 };
    const { e, calls } = env();
    expect(await confirmUpload(key, "ed@x.co", e)).toEqual({ ok: true, key, width: 3840, height: 2160 });
    expect(calls.head).not.toHaveBeenCalled();
    expect(calls.get).not.toHaveBeenCalled();
    expect(calls.delete).not.toHaveBeenCalled();
    expect(dbm.updateOne).not.toHaveBeenCalled();
  });

  it("does not delete a key that was confirmed while this request was checking it", async () => {
    const { e, calls } = env({}, undefined, new Error("transient"));
    // The first read sees no row; the re-read before delete sees the row a concurrent request wrote.
    dbm.sequence = [null, { width: 3840, height: 2160 }];
    expect(await confirmUpload(key, "ed@x.co", e)).toEqual({ ok: true, key, width: 3840, height: 2160 });
    expect(calls.delete).not.toHaveBeenCalled();
  });

  it("propagates a failed MEDIA.get and deletes nothing", async () => {
    const { e, calls } = env();
    (e.MEDIA as unknown as { get: () => Promise<never> }).get = async () => { throw new Error("transient"); };
    await expect(confirmUpload(key, "ed@x.co", e)).rejects.toThrow("transient");
    expect(calls.delete).not.toHaveBeenCalled();
    expect(dbm.updateOne).not.toHaveBeenCalled();
  });

  it("treats a key outside the prefix as missing with no bucket call", async () => {
    const { e, calls } = env();
    expect(await confirmUpload(`other/${sha}.jpg`, "ed@x.co", e)).toEqual({ ok: false, error: "missing" });
    expect(calls.head).not.toHaveBeenCalled();
    expect(calls.delete).not.toHaveBeenCalled();
  });
});
