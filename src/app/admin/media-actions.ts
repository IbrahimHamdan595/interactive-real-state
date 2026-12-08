"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireStaff } from "@/server/auth";
import { confirmUpload, startUploadFor, type MediaEnv } from "@/server/media";
import type { UploadError } from "@/lib/media";

const env = () => getCloudflareContext().env as unknown as MediaEnv;

export async function startUpload(input: { contentType: string; size: number; sha256: string }): Promise<{ ok: true; key: string; url: string } | { ok: false }> {
  try {
    await requireStaff(["owner", "editor"]);
    return await startUploadFor(input, env());
  } catch (e) {
    console.error("admin: upload start failed", e instanceof Error ? e.name : "unknown");
    return { ok: false };
  }
}

// Returns only key, width and height: size, uploadedBy and createdAt stay on the server.
export async function finishUpload(key: string): Promise<{ ok: true; key: string; width: number; height: number } | { ok: false; error: UploadError }> {
  try {
    const staff = await requireStaff(["owner", "editor"]);
    return await confirmUpload(key, staff.email, env());
  } catch (e) {
    console.error("admin: upload confirm failed", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "missing" };
  }
}
