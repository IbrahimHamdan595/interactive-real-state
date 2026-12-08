import { describe, expect, it } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";
import { canPublish, intField, l10nField, parseBuildingDetails, parseUnitTypeDetails, rescale, roomSlug, slotExists, slugify } from "@/lib/content";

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

describe("parseBuildingDetails", () => {
  const ok = { name_en: "Tower A", name_ar: "البرج أ", sortOrder: "3", published: "on" };
  it("parses valid input", () => expect(parseBuildingDetails(form(ok))).toEqual({ name: { en: "Tower A", ar: "البرج أ" }, sortOrder: 3, published: true }));
  it("reads an unticked box as unpublished", () => expect(parseBuildingDetails(form({ ...ok, published: "" }))?.published).toBe(false));
  it.each([
    ["a missing Arabic name", { ...ok, name_ar: "" }],
    ["sort order 1000", { ...ok, sortOrder: "1000" }],
    ["a negative sort order", { ...ok, sortOrder: "-1" }],
  ])("refuses %s", (_, o) => expect(parseBuildingDetails(form(o))).toBeNull());
});

describe("canPublish", () => {
  const b = buildings[0];
  const tower = { src: "/x", width: 10, height: 10 };
  it("needs a tower", () => expect(canPublish({ ...b, tower: null, floors: [{ number: 1, d: "M 0 0 Z" }] })).toBe(false));
  it("needs a drawn floor", () => expect(canPublish({ ...b, tower, floors: [{ number: 1, d: "" }, { number: 2, d: "" }] })).toBe(false));
  it("passes with a tower and a drawn floor", () => expect(canPublish({ ...b, tower, floors: [{ number: 1, d: "" }, { number: 2, d: "M 0 0 Z" }] })).toBe(true));
});

describe("parseUnitTypeDetails", () => {
  const ok = { name_en: "Type A1", name_ar: "النمط A1", description_en: "Line one.\nLine two.", description_ar: "سطر.\nسطر آخر.", bedrooms: "2", baths: "2", areaSqm: "118" };
  it("parses valid input and keeps a newline", () =>
    expect(parseUnitTypeDetails(form(ok))).toEqual({ name: { en: "Type A1", ar: "النمط A1" }, description: { en: "Line one.\nLine two.", ar: "سطر.\nسطر آخر." }, bedrooms: 2, baths: 2, areaSqm: 118 }));
  it.each([
    ["an area of 5", { ...ok, areaSqm: "5" }],
    ["an area of 2001", { ...ok, areaSqm: "2001" }],
    ["a missing Arabic description", { ...ok, description_ar: "" }],
    ["a description over 600", { ...ok, description_en: "x".repeat(601) }],
    ["11 bedrooms", { ...ok, bedrooms: "11" }],
    ["a fractional area", { ...ok, areaSqm: "90.5" }],
  ])("refuses %s", (_, o) => expect(parseUnitTypeDetails(form(o))).toBeNull());
});

describe("roomSlug", () => {
  it("slugifies the English name", () => expect(roomSlug({ en: "Master Bedroom", ar: "غرفة" }, [])).toBe("master-bedroom"));
  it("is null when taken", () => expect(roomSlug({ en: "Living", ar: "ص" }, ["living"])).toBeNull());
  it("is null for an Arabic-only English field", () => expect(roomSlug({ en: "الشرفة", ar: "الشرفة" }, [])).toBeNull());
});
