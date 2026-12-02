import type { Building, L10n, Project, Render, Room, Status, Unit, UnitType } from "./types.ts";

const W = 3840;
const H = 2160;
const render = (name: string): Render => ({ src: `/placeholders/${name}.png`, width: W, height: H });

export const project: Project = {
  slug: "sample-compound",
  name: { en: "Sample Compound", ar: "مجمّع تجريبي" },
  city: { en: "Beirut", ar: "بيروت" },
  description: {
    en: "Placeholder text. A compound of several residential buildings.",
    ar: "نص تجريبي. مجمّع سكني من عدة مبانٍ.",
  },
  // shortcut: placeholder until the developer's number arrives; Plan 3 reads it from the project record
  whatsappNumber: "0000000000",
  aerial: render("aerial"),
  buildingPaths: [
    { building: "a", d: "M 760 560 H 1480 V 1720 H 760 Z" },
    { building: "b", d: "M 1600 760 H 2240 V 1720 H 1600 Z" },
    { building: "c", d: "M 2360 960 H 3000 V 1720 H 2360 Z" },
  ],
};

const floors = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return { number: n, d: `M 1520 ${1880 - 140 * n} H 2320 V ${2020 - 140 * n} H 1520 Z` };
  });

export const buildings: Building[] = [
  { slug: "a", name: { en: "Building A", ar: "المبنى A" }, published: true, sortOrder: 1, tower: render("tower-a"), floors: floors(8) },
  { slug: "b", name: { en: "Building B", ar: "المبنى B" }, published: true, sortOrder: 2, tower: render("tower-b"), floors: floors(6) },
  { slug: "c", name: { en: "Building C", ar: "المبنى C" }, published: false, sortOrder: 3, tower: null, floors: [] },
];

const roomNames: Record<string, L10n> = {
  living: { en: "Living", ar: "الصالة" },
  kitchen: { en: "Kitchen", ar: "المطبخ" },
  bedroom: { en: "Bedroom", ar: "غرفة النوم" },
  bath: { en: "Bath", ar: "الحمّام" },
};
const dots: Record<string, [number, number]> = {
  living: [1100, 1000],
  kitchen: [2300, 800],
  bedroom: [2900, 1300],
  bath: [1800, 1600],
};
const rooms = (type: string, slugs: string[]): Room[] =>
  slugs.map((slug) => ({ slug, name: roomNames[slug], image: render(`room-${type}-${slug}`), dotX: dots[slug][0], dotY: dots[slug][1] }));

const all = ["living", "kitchen", "bedroom", "bath"];

export const unitTypes: UnitType[] = [
  {
    slug: "a1", building: "a", name: { en: "Type A1", ar: "النمط A1" }, bedrooms: 2, baths: 2, areaSqm: 118,
    description: {
      en: "Two bedrooms around an open living area.\nPlaceholder text describing the layout only.",
      ar: "غرفتا نوم حول صالة مفتوحة.\nنص تجريبي يصف المخطط فقط.",
    },
    cutaway: render("cutaway-a1"), rooms: rooms("a1", all),
  },
  {
    slug: "a2", building: "a", name: { en: "Type A2", ar: "النمط A2" }, bedrooms: 3, baths: 3, areaSqm: 165,
    description: {
      en: "Three bedrooms with a wide living area.\nPlaceholder text describing the layout only.",
      ar: "ثلاث غرف نوم مع صالة واسعة.\nنص تجريبي يصف المخطط فقط.",
    },
    cutaway: render("cutaway-a2"), rooms: rooms("a2", all),
  },
  {
    slug: "b1", building: "b", name: { en: "Type B1", ar: "النمط B1" }, bedrooms: 1, baths: 1, areaSqm: 82,
    description: {
      en: "One bedroom and a bright living area.\nPlaceholder text describing the layout only.",
      ar: "غرفة نوم واحدة وصالة مضيئة.\nنص تجريبي يصف المخطط فقط.",
    },
    cutaway: render("cutaway-b1"), rooms: rooms("b1", ["living", "bedroom", "bath"]),
  },
  {
    slug: "b2", building: "b", name: { en: "Type B2", ar: "النمط B2" }, bedrooms: 3, baths: 2, areaSqm: 148,
    description: {
      en: "Three bedrooms on a compact plan.\nPlaceholder text describing the layout only.",
      ar: "ثلاث غرف نوم في مخطط مدمج.\nنص تجريبي يصف المخطط فقط.",
    },
    cutaway: render("cutaway-b2"), rooms: rooms("b2", all),
  },
];

export const units: Unit[] = buildings.flatMap((b) => {
  const [first, second] = unitTypes.filter((t) => t.building === b.slug);
  return b.floors.flatMap((f) => {
    const aStatus: Status = f.number % 3 === 0 ? "sold" : "available";
    const bStatus: Status = f.number % 4 === 1 ? "reserved" : "available";
    const code = (side: string) => `${b.slug.toUpperCase()}${f.number}${side}`;
    return [
      { code: code("A"), building: b.slug, floor: f.number, type: first.slug, status: aStatus },
      { code: code("B"), building: b.slug, floor: f.number, type: second.slug, status: bStatus },
    ];
  });
});
