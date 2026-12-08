"use client";
import type { ImageLoaderProps } from "next/image";
import { mediaWidth } from "./media.ts";

export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (src.startsWith("/media/")) return `${src}?w=${mediaWidth(width)}`;
  // Next's own optimizer is off with a custom loader; under `next dev` the file is served as is.
  if (process.env.NODE_ENV === "development") return `${src}?w=${width}`;
  // OpenNext's worker serves this path from the static assets before Next runs.
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`;
}
