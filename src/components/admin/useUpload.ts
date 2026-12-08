"use client";

import { useState } from "react";
import { finishUpload, startUpload } from "@/app/admin/media-actions";
import { MAX_UPLOAD_BYTES, MEDIA_TYPES, UPLOAD_ERRORS } from "@/lib/media";

const FAILED = "Upload failed. Try again.";
type Outcome = { ok: true; key: string } | { ok: false; message: string };

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

// PUT with XMLHttpRequest: fetch has no upload progress.
const put = (url: string, file: File, sha256: string, onProgress: (n: number) => void) =>
  new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-amz-checksum-sha256", btoa(sha256.match(/../g)!.map((h) => String.fromCharCode(parseInt(h, 16))).join("")));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });

export function useUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  async function upload(file: File): Promise<Outcome> {
    // Checked before hashing, so a wrong file costs nothing.
    if (!Object.hasOwn(MEDIA_TYPES, file.type)) return { ok: false, message: UPLOAD_ERRORS["not-an-image"] };
    if (file.size > MAX_UPLOAD_BYTES) return { ok: false, message: UPLOAD_ERRORS["too-large"] };
    setProgress(0);
    try {
      const sha256 = hex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
      const start = await startUpload({ contentType: file.type, size: file.size, sha256 });
      if (!start.ok) return { ok: false, message: FAILED };
      if (!(await put(start.url, file, sha256, setProgress))) return { ok: false, message: FAILED };
      const done = await finishUpload(start.key);
      return done.ok ? { ok: true, key: done.key } : { ok: false, message: UPLOAD_ERRORS[done.error] };
    } catch {
      return { ok: false, message: FAILED };
    } finally {
      setProgress(null);
    }
  }
  return { upload, progress };
}
