import { describe, expect, it } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";
import { intField, l10nField, rescale, slotExists, slugify } from "@/lib/content";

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

describe("rescale", () => {
  it("is null for a first image or the same size", () => {
    expect(rescale(null, { width: 3840, height: 2160 })).toBeNull();
    expect(rescale({ src: "x", width: 3840, height: 2160 }, { width: 3840, height: 2160 })).toBeNull();
  });
  it("gives the ratio per axis", () =>
    expect(rescale({ src: "x", width: 1920, height: 1080 }, { width: 3840, height: 2160 })).toEqual({ sx: 2, sy: 2 }));
});

describe("slotExists", () => {
  const c = { project, buildings, unitTypes, units };
  it.each([
    [{ kind: "aerial" }, true],
    [{ kind: "tower", building: "a" }, true],
    [{ kind: "tower", building: "zzz" }, false],
    [{ kind: "cutaway", building: "a", type: "a1" }, true],
    [{ kind: "cutaway", building: "a", type: "b1" }, false],
    [{ kind: "room", building: "a", type: "a1", room: "living" }, true],
    [{ kind: "room", building: "a", type: "a1", room: "terrace" }, false],
  ] as const)("%j is %s", (slot, want) => expect(slotExists(c, slot)).toBe(want));
});
