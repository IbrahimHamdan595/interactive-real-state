import type { Building, Catalog, L10n, Render } from "@/data/types";

export const TEXT_MAX = { name: 80, description: 600 };

export function l10nField(form: FormData, base: string, max: number): L10n | null {
  const en = String(form.get(`${base}_en`) ?? "").trim();
  const ar = String(form.get(`${base}_ar`) ?? "").trim();
  return en && ar && en.length <= max && ar.length <= max ? { en, ar } : null;
}

export function intField(form: FormData, name: string, min: number, max: number): number | null {
  const v = String(form.get(name) ?? "").trim();
  if (!/^-?\d+$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

export const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40).replace(/-+$/, "");

export type Slot =
  | { kind: "aerial" }
  | { kind: "tower"; building: string }
  | { kind: "cutaway"; building: string; type: string }
  | { kind: "room"; building: string; type: string; room: string };

// Strict equality against catalog values, so a slot with non-string fields never matches.
export function slotExists(c: Catalog, slot: Slot): boolean {
  const type = () => c.unitTypes.find((t) => t.building === (slot as { building: string }).building && t.slug === (slot as { type: string }).type);
  switch (slot.kind) {
    case "aerial":
      return true;
    case "tower":
      return c.buildings.some((b) => b.slug === slot.building);
    case "cutaway":
      return !!type();
    case "room":
      return !!type()?.rooms.some((r) => r.slug === slot.room);
    default:
      return false;
  }
}

// The per-axis ratio that carries pixel coordinates from the old image to the new one; null when nothing needs to move.
export function rescale(old: Render | null, next: { width: number; height: number }): { sx: number; sy: number } | null {
  if (!old || (old.width === next.width && old.height === next.height)) return null;
  return { sx: next.width / old.width, sy: next.height / old.height };
}

export function parseBuildingDetails(form: FormData): { name: L10n; sortOrder: number; published: boolean } | null {
  const name = l10nField(form, "name", TEXT_MAX.name);
  const sortOrder = intField(form, "sortOrder", 0, 999);
  return name && sortOrder !== null ? { name, sortOrder, published: form.get("published") === "on" } : null;
}

// Visitors need a tower render to land on and one outlined floor to open.
export const canPublish = (b: Building) => !!b.tower && b.floors.some((f) => f.d !== "");

export function parseUnitTypeDetails(form: FormData): { name: L10n; description: L10n; bedrooms: number; baths: number; areaSqm: number } | null {
  const name = l10nField(form, "name", TEXT_MAX.name);
  const description = l10nField(form, "description", TEXT_MAX.description);
  const bedrooms = intField(form, "bedrooms", 0, 10);
  const baths = intField(form, "baths", 0, 10);
  const areaSqm = intField(form, "areaSqm", 10, 2000);
  return name && description && bedrooms !== null && baths !== null && areaSqm !== null ? { name, description, bedrooms, baths, areaSqm } : null;
}

export function roomSlug(name: L10n, taken: string[]): string | null {
  const slug = slugify(name.en);
  return slug && !taken.includes(slug) ? slug : null;
}
