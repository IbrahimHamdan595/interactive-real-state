import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FloorList } from "@/components/admin/FloorList";

vi.mock("@/app/admin/content-actions", () => ({ addFloor: async () => null, removeFloor: async () => null }));

it("floors start with a plain Remove button and no hidden remove form", () => {
  const html = renderToStaticMarkup(createElement(FloorList, { slug: "a", floors: [{ number: 1, drawn: true }, { number: 2, drawn: false }] }));
  expect(html).toContain('aria-label="Remove floor 1"');
  expect(html).toContain('aria-label="Remove floor 2"');
  expect(html).not.toContain("Confirm remove floor");
  expect(html).not.toContain('type="hidden"');
});
