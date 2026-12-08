import { describe, expect, it } from "vitest";
import { intField, l10nField, slugify } from "@/lib/content";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("l10nField", () => {
  it("reads both languages, trimmed", () =>
    expect(l10nField(form({ name_en: " Tower A ", name_ar: " البرج أ " }), "name", 80)).toEqual({ en: "Tower A", ar: "البرج أ" }));
  it.each([
    ["an empty Arabic field", { name_en: "A", name_ar: "" }],
    ["a whitespace-only English field", { name_en: "   ", name_ar: "أ" }],
    ["81 characters", { name_en: "x".repeat(81), name_ar: "أ" }],
    ["a missing pair", {}],
  ])("refuses %s", (_, o) => expect(l10nField(form(o), "name", 80)).toBeNull());
});

describe("intField", () => {
  it("reads whole numbers in range", () => {
    expect(intField(form({ n: "3" }), "n", 0, 10)).toBe(3);
    expect(intField(form({ n: " 4 " }), "n", 0, 10)).toBe(4);
  });
  it.each(["-1", "2.5", "1e3", "", "11"])("refuses %j", (v) => expect(intField(form({ n: v }), "n", 0, 10)).toBeNull());
  it("refuses a missing field", () => expect(intField(form({}), "n", 0, 10)).toBeNull());
});

describe("slugify", () => {
  it("makes lower-case ascii slugs", () => {
    expect(slugify("Master Bedroom")).toBe("master-bedroom");
    expect(slugify("  Living / Dining ")).toBe("living-dining");
    expect(slugify("الشرفة")).toBe("");
    expect(slugify("a".repeat(50)).length).toBe(40);
  });
  it("does not end on a dash after cutting", () => expect(slugify("a".repeat(39) + " b")).toBe("a".repeat(39)));
});
