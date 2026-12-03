import { expect, it } from "vitest";
import { catalogDocs } from "@/server/catalog-docs";
import { project, buildings, unitTypes, units } from "@/data/mock";

const docs = catalogDocs({ project, buildings, unitTypes, units });

it("maps the mock catalog one-to-one", () => {
  expect(docs.projects).toHaveLength(1);
  expect(docs.buildings).toHaveLength(3);
  expect(docs.unitTypes).toHaveLength(4);
  expect(docs.units).toHaveLength(28);
});

it("keeps every key unique", () => {
  expect(new Set(docs.units.map((u) => u.code)).size).toBe(28);
  expect(new Set(docs.unitTypes.map((t) => `${t.building}/${t.slug}`)).size).toBe(4);
});

it("adds no Mongo-only fields", () => {
  for (const d of [...docs.buildings, ...docs.units]) expect(d).not.toHaveProperty("_id");
});
