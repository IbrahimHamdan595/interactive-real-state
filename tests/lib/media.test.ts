import { expect, it } from "vitest";
import { hexToBase64, isMediaKey, mediaFormat, mediaKey, mediaWidth } from "../../src/lib/media";

const sha = "a".repeat(64), prefix = "dev/sample-compound";
it("builds and recognises keys under this site's prefix only", () => {
  expect(mediaKey(prefix, sha, "image/jpeg")).toBe(`${prefix}/${sha}.jpg`);
  expect(isMediaKey(`${prefix}/${sha}.webp`, prefix)).toBe(true);
  for (const k of [`other/x/${sha}.jpg`, `${prefix}/${sha}.gif`, `${prefix}/${sha.slice(1)}.jpg`, `${prefix}/../${sha}.jpg`, `${prefix}/${sha}.jpg/x`, `${prefix}/${sha.toUpperCase()}.jpg`])
    expect(isMediaKey(k, prefix)).toBe(false);
});
it("rounds any width up to a served one", () => expect([1, 960, 961, 3840, 5000].map(mediaWidth)).toEqual([960, 960, 1920, 3840, 3840]));
it("serves AVIF only at 960 and only when accepted", () => {
  expect(mediaFormat("image/avif,image/webp,*/*", 960)).toBe("image/avif");
  expect(mediaFormat("image/avif,image/webp,*/*", 1920)).toBe("image/webp");
  expect(mediaFormat("image/webp,*/*", 960)).toBe("image/webp");
  expect(mediaFormat(null, 960)).toBe("image/webp");
});
it("turns a hex digest into the base64 checksum header", () => expect(hexToBase64("00ff10")).toBe("AP8Q"));
