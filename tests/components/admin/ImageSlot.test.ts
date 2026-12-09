import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ImageSlot } from "@/components/admin/ImageSlot";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/app/admin/media-actions", () => ({ startUpload: async () => ({ ok: false }), finishUpload: async () => ({ ok: false }) }));

it("ImageSlot shows a stored media render through the media route at 960", () => {
  const html = renderToStaticMarkup(
    createElement(ImageSlot, {
      label: "Aerial render",
      render: { src: "/media/dev/sample-compound/abc.png", width: 3840, height: 2160 },
      assign: async () => ({ ok: true }),
    }),
  );
  const src = /<img[^>]*alt="Current Aerial render"[^>]*src="([^"]+)"|<img[^>]*src="([^"]+)"[^>]*alt="Current Aerial render"/.exec(html);
  expect(src?.[1] ?? src?.[2]).toBe("/media/dev/sample-compound/abc.png?w=960");
});
