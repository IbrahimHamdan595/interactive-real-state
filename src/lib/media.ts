// Pure and browser-safe. Server files that plain Node scripts import use relative .ts imports.
export const MEDIA_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type MediaType = keyof typeof MEDIA_TYPES;
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MIN_WIDTH = 1920;
export const MAX_SIDE = 12000;
export const MEDIA_WIDTHS = [960, 1920, 3840] as const;

export type UploadError = "missing" | "too-large" | "not-an-image" | "too-small" | "checksum";
export const UPLOAD_ERRORS: Record<UploadError, string> = {
  missing: "The upload didn't arrive. Try again.",
  "too-large": "This file is too big. Use an image under 20 MB and under 12,000 px on each side.",
  "not-an-image": "This file isn't a JPEG, PNG or WebP image.",
  "too-small": "This image is narrower than 1,920 px. Upload the full render (3,840 px wide).",
  checksum: "The file changed on the way. Try again.",
};

export const mediaKey = (prefix: string, sha256: string, type: MediaType): string => `${prefix}/${sha256}.${MEDIA_TYPES[type]}`;

export function isMediaKey(key: string, prefix: string): boolean {
  return key.startsWith(`${prefix}/`) && /^[0-9a-f]{64}\.(jpg|png|webp)$/.test(key.slice(prefix.length + 1));
}

export const mediaWidth = (width: number): 960 | 1920 | 3840 => MEDIA_WIDTHS.find((w) => w >= width) ?? 3840;

export const mediaFormat = (accept: string | null, width: number): "image/avif" | "image/webp" =>
  width === 960 && accept?.includes("image/avif") ? "image/avif" : "image/webp";

export const hexToBase64 = (hex: string): string => btoa(hex.match(/../g)!.map((b) => String.fromCharCode(parseInt(b, 16))).join(""));
