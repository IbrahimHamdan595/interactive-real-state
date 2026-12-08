import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";

const t = vi.hoisted(() => ({ deny: false, calls: [] as unknown[], assigned: [] as unknown[][], outlined: [] as unknown[][], writes: [] as unknown[][], tags: [] as string[], result: { ok: true } as unknown }));
vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  return {
    AccessDenied,
    requireStaff: async (allowed: string[]) => {
      t.calls.push(allowed);
      if (t.deny) throw new AccessDenied();
      return { email: "ed@x.co", role: "editor" };
    },
  };
});
vi.mock("@/server/content", () => ({
  assignImage: async (...a: unknown[]) => (t.assigned.push(a), t.result),
  updateBuildingOutlines: async (...a: unknown[]) => (t.outlined.push(a), t.result),
  updateBuilding: async (...a: unknown[]) => (t.writes.push(["updateBuilding", ...a]), t.result),
  insertFloor: async (...a: unknown[]) => (t.writes.push(["insertFloor", ...a]), t.result),
  deleteFloor: async (...a: unknown[]) => (t.writes.push(["deleteFloor", ...a]), t.result),
  updateUnitType: async (...a: unknown[]) => (t.writes.push(["updateUnitType", ...a]), t.result),
  insertRoom: async (...a: unknown[]) => (t.writes.push(["insertRoom", ...a]), t.result),
  updateRoomName: async (...a: unknown[]) => (t.writes.push(["updateRoomName", ...a]), t.result),
  deleteRoom: async (...a: unknown[]) => (t.writes.push(["deleteRoom", ...a]), t.result),
  updateRoomDots: async (...a: unknown[]) => (t.writes.push(["updateRoomDots", ...a]), t.result),
  updateFloorOutlines: async (...a: unknown[]) => (t.writes.push(["updateFloorOutlines", ...a]), t.result),
}));
vi.mock("@/data", () => ({ getCatalog: async () => ({ project, buildings, unitTypes, units }) }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: { MEDIA_PREFIX: "dev/sample-compound" } }) }));
vi.mock("next/cache", () => ({ updateTag: (x: string) => t.tags.push(x) }));

import { addFloor, addRoom, removeFloor, removeRoom, saveBuilding, saveBuildingOutlines, saveFloorOutlines, saveRoomDots, saveRoomName, saveUnitType, setImage } from "@/app/admin/content-actions";

const key = `dev/sample-compound/${"a".repeat(64)}.jpg`;

beforeEach(() => {
  t.deny = false;
  t.calls = [];
  t.assigned = [];
  t.outlined = [];
  t.writes = [];
  t.tags = [];
  t.result = { ok: true };
});

it("checks owner and editor, assigns, then updates the tag once", async () => {
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: true });
  expect(t.calls).toEqual([["owner", "editor"]]);
  expect(t.assigned).toEqual([[{ kind: "aerial" }, key, "ed@x.co"]]);
  expect(t.tags).toEqual(["catalog"]);
});

it("writes nothing and updates no tag on AccessDenied", async () => {
  t.deny = true;
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: false });
  expect(t.assigned).toEqual([]);
  expect(t.tags).toEqual([]);
});

it.each([
  ["a slot not in the catalog", { kind: "tower", building: "zzz" }, key],
  ["a malformed slot", { kind: "nope" }, key],
  ["a key outside the prefix", { kind: "aerial" }, `other/${"a".repeat(64)}.jpg`],
  ["a traversal key", { kind: "aerial" }, `dev/sample-compound/../${"a".repeat(64)}.jpg`],
])("does not assign for %s", async (_, slot, k) => {
  await expect(setImage(slot as never, k)).resolves.toEqual({ ok: false });
  expect(t.assigned).toEqual([]);
  expect(t.tags).toEqual([]);
});

it("updates no tag when the write fails", async () => {
  t.result = { ok: false };
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: false });
  expect(t.tags).toEqual([]);
});

it("logs a thrown write by error name only", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  t.result = Promise.reject(new TypeError("secret host"));
  await expect(setImage({ kind: "aerial" }, key)).resolves.toEqual({ ok: false });
  expect(spy.mock.calls).toEqual([["admin: image write failed", "TypeError"]]);
  expect(t.tags).toEqual([]);
  spy.mockRestore();
});

describe("saveBuildingOutlines", () => {
  // The mock aerial is 3840 × 2160 and its buildings are a, b and c; a save lists every one of them.
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  const all = (a: unknown) => [{ id: "a", points: a }, { id: "b", points: [] }, { id: "c", points: [] }];

  it("checks owner and editor, writes the parsed outlines, then updates the tag once", async () => {
    await expect(saveBuildingOutlines(all(tri))).resolves.toEqual({ ok: true });
    expect(t.calls).toEqual([["owner", "editor"]]);
    expect(t.outlined).toEqual([[[{ id: "a", d: "M 0 0 L 10 0 L 10 10 Z" }, { id: "b", d: "" }, { id: "c", d: "" }], "ed@x.co"]]);
    expect(t.tags).toEqual(["catalog"]);
  });

  it("writes nothing on AccessDenied", async () => {
    t.deny = true;
    await expect(saveBuildingOutlines(all(tri))).resolves.toEqual({ ok: false });
    expect(t.outlined).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it.each([
    ["an unknown building", [...all(tri), { id: "zzz", points: tri }]],
    ["a point outside the aerial", all([...tri.slice(0, 2), { x: 3841, y: 0 }])],
    ["an open outline", all(tri.slice(0, 2))],
    ["a subset of the buildings", all(tri).slice(0, 2)],
    ["an empty list", []],
    ["not a list", { id: "a", points: tri }],
  ])("writes nothing for %s", async (_, shapes) => {
    await expect(saveBuildingOutlines(shapes)).resolves.toEqual({ ok: false });
    expect(t.outlined).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it("updates no tag when the write fails, and logs a throw by name only", async () => {
    t.result = { ok: false };
    await expect(saveBuildingOutlines(all([]))).resolves.toEqual({ ok: false });
    expect(t.outlined).toHaveLength(1);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    t.result = Promise.reject(new TypeError("secret host"));
    await expect(saveBuildingOutlines(all([]))).resolves.toEqual({ ok: false });
    expect(spy.mock.calls).toEqual([["admin: outline write failed", "TypeError"]]);
    expect(t.tags).toEqual([]);
    spy.mockRestore();
  });
});

describe("building and floor actions", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  const details = { name_en: "Tower A", name_ar: "البرج أ", sortOrder: "1", published: "on" };
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  // Building A has floors 1 to 8 and a 3840 × 2160 tower.
  const floorsOf = (drawn: unknown) => Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), points: i === 0 ? drawn : [] }));

  const calls: [string, () => Promise<unknown>, string][] = [
    ["saveBuilding", () => saveBuilding("a", null, form(details)), "updateBuilding"],
    ["addFloor", () => addFloor("a", null, form({ number: "9" })), "insertFloor"],
    ["removeFloor", () => removeFloor("a", null, form({ number: "8" })), "deleteFloor"],
    ["saveFloorOutlines", () => saveFloorOutlines("a", floorsOf(tri)), "updateFloorOutlines"],
  ];

  it.each(calls)("%s checks owner and editor, writes, then updates the tag once", async (_, call, write) => {
    await expect(call()).resolves.toMatchObject({ ok: true });
    expect(t.calls).toEqual([["owner", "editor"]]);
    expect(t.writes.map((w) => w[0])).toEqual([write]);
    expect(t.tags).toEqual(["catalog"]);
  });

  it.each(calls)("%s writes nothing on AccessDenied", async (_, call) => {
    t.deny = true;
    await expect(call()).resolves.toMatchObject({ ok: false });
    expect(t.writes).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it.each(calls)("%s updates no tag when the write fails, and logs a throw by name only", async (_, call) => {
    t.result = { ok: false };
    await expect(call()).resolves.toMatchObject({ ok: false });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    t.result = Promise.reject(new TypeError("secret host"));
    await expect(call()).resolves.toMatchObject({ ok: false });
    expect(spy.mock.calls.map((c) => c[1])).toEqual(["TypeError"]);
    expect(t.tags).toEqual([]);
    spy.mockRestore();
  });

  it("passes the parsed details and the staff email to updateBuilding", async () => {
    await saveBuilding("a", null, form(details));
    expect(t.writes).toEqual([["updateBuilding", "a", { name: { en: "Tower A", ar: "البرج أ" }, sortOrder: 1, published: true }, "ed@x.co"]]);
  });

  it.each([
    ["saveBuilding with no Arabic name", () => saveBuilding("a", null, form({ ...details, name_ar: "" })), "Fill in the English and Arabic name (up to 80 characters) and a sort order from 0 to 999."],
    ["saveBuilding with sort order 1000", () => saveBuilding("a", null, form({ ...details, sortOrder: "1000" })), "Fill in the English and Arabic name (up to 80 characters) and a sort order from 0 to 999."],
    ["addFloor with 201", () => addFloor("a", null, form({ number: "201" })), "Enter a floor number from -5 to 200."],
    ["addFloor with text", () => addFloor("a", null, form({ number: "x" })), "Enter a floor number from -5 to 200."],
  ])("writes nothing for %s", async (_, call, message) => {
    await expect(call()).resolves.toEqual({ ok: false, message });
    expect(t.writes).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it.each([
    ["saveBuilding", () => saveBuilding("zzz", null, form(details))],
    ["addFloor", () => addFloor("zzz", null, form({ number: "9" }))],
    ["removeFloor", () => removeFloor("zzz", null, form({ number: "1" }))],
    ["removeFloor of a floor the building lacks", () => removeFloor("a", null, form({ number: "99" }))],
    ["saveFloorOutlines", () => saveFloorOutlines("zzz", [])],
    ["saveFloorOutlines with a building that has no tower", () => saveFloorOutlines("c", [])],
  ])("%s writes nothing for an unknown target", async (_, call) => {
    await expect(call()).resolves.toMatchObject({ ok: false });
    expect(t.writes).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it("shows the plain copy for each refusal", async () => {
    t.result = { ok: false, error: "publish-incomplete" };
    await expect(saveBuilding("a", null, form(details))).resolves.toEqual({ ok: false, message: "Add a tower render and draw at least one floor before publishing." });
    t.result = { ok: false, error: "floor-exists" };
    await expect(addFloor("a", null, form({ number: "8" }))).resolves.toEqual({ ok: false, message: "That floor already exists." });
    t.result = { ok: false, error: "floor-has-units" };
    await expect(removeFloor("a", null, form({ number: "7" }))).resolves.toEqual({ ok: false, message: "This floor has units, so it can't be removed." });
    expect(t.tags).toEqual([]);
  });

  it.each([
    ["a floor that isn't in the building", [...floorsOf(tri), { id: "9", points: [] }]],
    ["a subset of the floors", floorsOf(tri).slice(0, 7)],
    ["a point outside the tower", floorsOf([...tri.slice(0, 2), { x: 3841, y: 0 }])],
    ["an open outline", floorsOf(tri.slice(0, 2))],
  ])("saveFloorOutlines writes nothing for %s", async (_, shapes) => {
    await expect(saveFloorOutlines("a", shapes)).resolves.toEqual({ ok: false });
    expect(t.writes).toEqual([]);
  });

  it("writes the floor outlines as ids and paths", async () => {
    await saveFloorOutlines("a", floorsOf(tri));
    expect(t.writes[0]).toEqual(["updateFloorOutlines", "a", [{ id: "1", d: "M 0 0 L 10 0 L 10 10 Z" }, ...Array.from({ length: 7 }, (_, i) => ({ id: String(i + 2), d: "" }))], "ed@x.co"]);
  });
});

describe("unit type and room actions", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  const details = { name_en: "Type A1", name_ar: "النمط A1", description_en: "One.\nTwo.", description_ar: "واحد.\nاثنان.", bedrooms: "2", baths: "2", areaSqm: "118" };
  const add = { name_en: "Balcony", name_ar: "الشرفة", key };
  const rename = { name_en: "Lounge", name_ar: "الصالة" };
  const allDots = (living: unknown) => ["living", "kitchen", "bedroom", "bath"].map((id) => ({ id, points: [id === "living" ? living : { x: 5, y: 6 }] }));

  const calls: [string, () => Promise<unknown>, string][] = [
    ["saveUnitType", () => saveUnitType("a", "a1", null, form(details)), "updateUnitType"],
    ["addRoom", () => addRoom("a", "a1", form(add)), "insertRoom"],
    ["saveRoomName", () => saveRoomName("a", "a1", "living", null, form(rename)), "updateRoomName"],
    ["removeRoom", () => removeRoom("a", "a1", "living", null, form({})), "deleteRoom"],
    ["saveRoomDots", () => saveRoomDots("a", "a1", allDots({ x: 10, y: 20 })), "updateRoomDots"],
  ];

  it.each(calls)("%s checks owner and editor, writes, then updates the tag once", async (_, call, write) => {
    await expect(call()).resolves.toMatchObject({ ok: true });
    expect(t.calls).toEqual([["owner", "editor"]]);
    expect(t.writes.map((w) => w[0])).toEqual([write]);
    expect(t.tags).toEqual(["catalog"]);
  });

  it.each(calls)("%s writes nothing on AccessDenied", async (_, call) => {
    t.deny = true;
    await expect(call()).resolves.toMatchObject({ ok: false });
    expect(t.writes).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it.each(calls)("%s updates no tag when the write fails, and logs a throw by name only", async (_, call) => {
    t.result = { ok: false };
    await expect(call()).resolves.toMatchObject({ ok: false });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    t.result = Promise.reject(new TypeError("secret host"));
    await expect(call()).resolves.toMatchObject({ ok: false });
    expect(spy.mock.calls.map((c) => c[1])).toEqual(["TypeError"]);
    expect(t.tags).toEqual([]);
    spy.mockRestore();
  });

  it("passes the parsed details and the staff email", async () => {
    await saveUnitType("a", "a1", null, form(details));
    await addRoom("a", "a1", form(add));
    await saveRoomName("a", "a1", "living", null, form(rename));
    await saveRoomDots("a", "a1", allDots({ x: 10.4, y: 20 }));
    expect(t.writes).toEqual([
      ["updateUnitType", "a", "a1", { name: { en: "Type A1", ar: "النمط A1" }, description: { en: "One.\nTwo.", ar: "واحد.\nاثنان." }, bedrooms: 2, baths: 2, areaSqm: 118 }, "ed@x.co"],
      ["insertRoom", "a", "a1", { en: "Balcony", ar: "الشرفة" }, key, "ed@x.co"],
      ["updateRoomName", "a", "a1", "living", { en: "Lounge", ar: "الصالة" }, "ed@x.co"],
      ["updateRoomDots", "a", "a1", [{ id: "living", x: 10, y: 20 }, { id: "kitchen", x: 5, y: 6 }, { id: "bedroom", x: 5, y: 6 }, { id: "bath", x: 5, y: 6 }], "ed@x.co"],
    ]);
  });

  it.each([
    ["saveUnitType with an area of 5", () => saveUnitType("a", "a1", null, form({ ...details, areaSqm: "5" })), "Fill in English and Arabic (names up to 80 characters, descriptions up to 600). Bedrooms and baths are 0–10; area is 10–2,000 m²."],
    ["saveUnitType with no Arabic description", () => saveUnitType("a", "a1", null, form({ ...details, description_ar: "" })), "Fill in English and Arabic (names up to 80 characters, descriptions up to 600). Bedrooms and baths are 0–10; area is 10–2,000 m²."],
    ["addRoom with an Arabic-only English name", () => addRoom("a", "a1", form({ ...add, name_en: "الشرفة" })), "Use Latin letters or digits in the English name."],
    ["addRoom with no Arabic name", () => addRoom("a", "a1", form({ ...add, name_ar: "" })), "Fill in English and Arabic (names up to 80 characters, descriptions up to 600). Bedrooms and baths are 0–10; area is 10–2,000 m²."],
    ["addRoom with a name that exists", () => addRoom("a", "a1", form({ ...add, name_en: "Living" })), "A room with this English name already exists."],
    ["saveRoomName with no Arabic name", () => saveRoomName("a", "a1", "living", null, form({ ...rename, name_ar: "" })), "Fill in English and Arabic (names up to 80 characters, descriptions up to 600). Bedrooms and baths are 0–10; area is 10–2,000 m²."],
  ])("writes nothing for %s", async (_, call, message) => {
    await expect(call()).resolves.toEqual({ ok: false, message });
    expect(t.writes).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it.each([
    ["addRoom with a key outside the prefix", () => addRoom("a", "a1", form({ ...add, key: `other/${"a".repeat(64)}.jpg` }))],
    ["saveUnitType for an unknown type", () => saveUnitType("a", "zzz", null, form(details))],
    ["saveUnitType for another building's type", () => saveUnitType("b", "a1", null, form(details))],
    ["addRoom for an unknown type", () => addRoom("a", "zzz", form(add))],
    ["saveRoomName for an unknown room", () => saveRoomName("a", "a1", "zzz", null, form(rename))],
    ["removeRoom for an unknown room", () => removeRoom("a", "a1", "zzz", null, form({}))],
    ["saveRoomDots for an unknown type", () => saveRoomDots("a", "zzz", [])],
    ["saveRoomDots with a subset of the rooms", () => saveRoomDots("a", "a1", allDots({ x: 1, y: 1 }).slice(1))],
    ["saveRoomDots with a dot outside the cutaway", () => saveRoomDots("a", "a1", allDots({ x: 3841, y: 0 }))],
    ["saveRoomDots with two points", () => saveRoomDots("a", "a1", allDots({ x: 1, y: 1 }).map((s) => ({ ...s, points: [...s.points, { x: 2, y: 2 }] })))],
  ])("%s writes nothing", async (_, call) => {
    await expect(call()).resolves.toMatchObject({ ok: false });
    expect(t.writes).toEqual([]);
    expect(t.tags).toEqual([]);
  });

  it("shows the plain copy for room-exists from the write", async () => {
    t.result = { ok: false, error: "room-exists" };
    await expect(addRoom("a", "a1", form(add))).resolves.toEqual({ ok: false, message: "A room with this English name already exists." });
    expect(t.tags).toEqual([]);
  });
});
