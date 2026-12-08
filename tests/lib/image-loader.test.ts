import { afterEach, expect, it, vi } from "vitest";
import imageLoader from "../../src/lib/image-loader";

const sha = "a".repeat(64), prefix = "dev/sample-compound";
afterEach(() => vi.unstubAllEnvs());
it("loads media from the media route at a served width", () =>
  expect(imageLoader({ src: `/media/${prefix}/${sha}.jpg`, width: 1080 })).toBe(`/media/${prefix}/${sha}.jpg?w=1920`));
it("loads other images through /_next/image in production", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(imageLoader({ src: "/placeholders/aerial.png", width: 960, quality: 75 })).toBe("/_next/image?url=%2Fplaceholders%2Faerial.png&w=960&q=75");
});
it("serves other images as is under next dev", () => {
  vi.stubEnv("NODE_ENV", "development");
  expect(imageLoader({ src: "/placeholders/aerial.png", width: 960 })).toBe("/placeholders/aerial.png?w=960");
});
