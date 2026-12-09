import { expect, it } from "vitest";
import { buildings } from "@/data/mock";
import { forVisitor } from "@/data/catalog";

it("an unpublished building ships no tower and no floors", () => {
  const c = { ...buildings.find((b) => !b.published)!, tower: { src: "/x.png", width: 1, height: 1 }, floors: [{ number: 1, d: "M0 0" }] };
  expect(forVisitor(c)).toEqual({ ...c, tower: null, floors: [] });
});

it("a published building is unchanged", () => {
  const b = buildings.find((x) => x.published)!;
  expect(forVisitor(b)).toBe(b);
});
