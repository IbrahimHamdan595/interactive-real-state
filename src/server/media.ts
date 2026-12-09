// Relative .ts imports: scripts/presign-check runs this under plain Node, which has no "@/" alias.
import { AwsClient } from "aws4fetch";
import { withDb } from "./db.ts";
import { MAX_SIDE, MAX_UPLOAD_BYTES, MEDIA_TYPES, MEDIA_WIDTHS, MIN_WIDTH, hexToBase64, isMediaKey, mediaFormat, mediaKey, type MediaType, type UploadError } from "../lib/media.ts";

export type MediaEnv = { MEDIA: R2Bucket; IMAGES: ImagesBinding; MEDIA_PREFIX: string; MEDIA_BUCKET: string; R2_ACCOUNT_ID: string; R2_ACCESS_KEY_ID?: string; R2_SECRET_ACCESS_KEY?: string };

export async function presignPut(o: { accountId: string; bucket: string; key: string; contentType: MediaType; checksum: string; accessKeyId: string; secretAccessKey: string }): Promise<string> {
  const client = new AwsClient({ accessKeyId: o.accessKeyId, secretAccessKey: o.secretAccessKey, service: "s3", region: "auto" });
  const signed = await client.sign(
    new Request(`https://${o.accountId}.r2.cloudflarestorage.com/${o.bucket}/${o.key}?X-Amz-Expires=300`, { method: "PUT", headers: { "Content-Type": o.contentType, "x-amz-checksum-sha256": o.checksum } }),
    { aws: { signQuery: true, allHeaders: true } },
  );
  return signed.url;
}

export async function startUploadFor(input: unknown, env: MediaEnv): Promise<{ ok: true; key: string; url: string } | { ok: false }> {
  const i = input as { contentType?: unknown; size?: unknown; sha256?: unknown } | null;
  if (!i || typeof i.contentType !== "string" || !Object.hasOwn(MEDIA_TYPES, i.contentType)) return { ok: false };
  if (typeof i.size !== "number" || !Number.isInteger(i.size) || i.size < 1 || i.size > MAX_UPLOAD_BYTES) return { ok: false };
  if (typeof i.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(i.sha256)) return { ok: false };
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
    console.error("media: R2 signing keys are not set");
    return { ok: false };
  }
  const contentType = i.contentType as MediaType;
  const key = mediaKey(env.MEDIA_PREFIX, i.sha256, contentType);
  const url = await presignPut({ accountId: env.R2_ACCOUNT_ID, bucket: env.MEDIA_BUCKET, key, contentType, checksum: hexToBase64(i.sha256), accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY });
  return { ok: true, key, url };
}

const sameBytes = (a: ArrayBuffer, b: ArrayBuffer) => a.byteLength === b.byteLength && new Uint8Array(a).every((v, n) => v === new Uint8Array(b)[n]);

export async function confirmUpload(key: string, uploadedBy: string, env: MediaEnv): Promise<{ ok: true; key: string; width: number; height: number } | { ok: false; error: UploadError }> {
  // The key is checked before any bucket call, so a caller can't probe or delete other objects.
  if (!isMediaKey(key, env.MEDIA_PREFIX)) return { ok: false, error: "missing" };
  // Keys are content-addressed: an already-confirmed key is live, so it is never re-checked or deleted.
  const known = await withDb((db) => db.collection("media").findOne({ key }, { projection: { _id: 0, width: 1, height: 1 } }));
  if (known) return { ok: true, key, width: known.width as number, height: known.height as number };
  const head = await env.MEDIA.head(key);
  if (!head) return { ok: false, error: "missing" };
  const reject = async (error: UploadError) => {
    // A concurrent request may have confirmed this key since the first read: never delete a confirmed key.
    const now = await withDb((db) => db.collection("media").findOne({ key }, { projection: { _id: 0, width: 1, height: 1 } }));
    if (now) return { ok: true as const, key, width: now.width as number, height: now.height as number };
    await env.MEDIA.delete(key);
    return { ok: false as const, error };
  };
  if (head.size > MAX_UPLOAD_BYTES) return reject("too-large");
  const contentType = head.httpMetadata?.contentType ?? "";
  const ext = key.slice(key.lastIndexOf(".") + 1);
  if (!Object.hasOwn(MEDIA_TYPES, contentType) || MEDIA_TYPES[contentType as MediaType] !== ext) return reject("not-an-image");
  const stored = head.checksums.sha256;
  const hash = key.slice(env.MEDIA_PREFIX.length + 1, -(ext.length + 1));
  if (!stored || !sameBytes(stored, Uint8Array.from(atob(hexToBase64(hash)), (c) => c.charCodeAt(0)).buffer)) return reject("checksum");
  // A failed read propagates and deletes nothing: only a bad image is rejected.
  const obj = await env.MEDIA.get(key);
  if (!obj) return { ok: false, error: "missing" };
  let info: ImageInfoResponse;
  try {
    info = await env.IMAGES.info(obj.body);
  } catch {
    return reject("not-an-image");
  }
  if (!Object.hasOwn(MEDIA_TYPES, info.format) || !("width" in info)) return reject("not-an-image");
  if (info.width < MIN_WIDTH) return reject("too-small");
  if (info.width > MAX_SIDE || info.height > MAX_SIDE) return reject("too-large");
  const { width, height } = info;
  await withDb((db) =>
    db.collection("media").updateOne({ key }, { $setOnInsert: { key, contentType, width, height, size: head.size, uploadedBy, createdAt: new Date() } }, { upsert: true }),
  );
  return { ok: true, key, width, height };
}

export async function serveMedia(key: string, width: number, accept: string | null, env: MediaEnv): Promise<Response> {
  if (!isMediaKey(key, env.MEDIA_PREFIX) || !(MEDIA_WIDTHS as readonly number[]).includes(width)) return new Response(null, { status: 404 });
  const obj = await env.MEDIA.get(key);
  if (!obj) return new Response(null, { status: 404 });
  try {
    const out = await env.IMAGES.input(obj.body).transform({ width, fit: "scale-down" }).output({ format: mediaFormat(accept, width), quality: 75 });
    const res = out.response();
    return new Response(res.body, { headers: { "content-type": res.headers.get("content-type") ?? "", "cache-control": "public, max-age=31536000, immutable", vary: "Accept" } });
  } catch (e) {
    console.error("media: transform failed", e instanceof Error ? e.name : "unknown");
    return new Response(null, { status: 502 });
  }
}
