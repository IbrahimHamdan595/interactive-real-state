import { beforeEach, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";

const store = vi.hoisted(() => ({ docs: {} as Record<string, unknown[]>, finds: [] as unknown[][], opens: 0 }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (db: unknown) => Promise<unknown>) => {
    store.opens++;
    return fn({
      collection: (name: string) => ({
        find: (...args: unknown[]) => {
          store.finds.push([name, ...args]);
          return { toArray: async () => store.docs[name] ?? [] };
        },
      }),
    });
  },
}));

import { loadCatalog, PROJECTIONS } from "@/server/catalog";

beforeEach(() => {
  store.docs = { projects: [project], buildings, unitTypes, units };
  store.finds = [];
  store.opens = 0;
});

it("reads the four collections in one withDb call with their explicit projections", async () => {
  await expect(loadCatalog()).resolves.toEqual({ project, buildings, unitTypes, units });
  expect(store.opens).toBe(1);
  expect(store.finds).toEqual(
    (["projects", "buildings", "unitTypes", "units"] as const).map((name) => [name, {}, { projection: PROJECTIONS[name] }]),
  );
});

it("fails when the project is missing", async () => {
  store.docs.projects = [];
  await expect(loadCatalog()).rejects.toThrow("catalog has no project");
});

it.each([
  ["projects", project],
  ["buildings", buildings[0]],
  ["unitTypes", unitTypes[0]],
  ["units", units[0]],
] as const)("projects exactly the fields the site types declare: %s", (name, doc) => {
  const { _id, ...fields } = PROJECTIONS[name];
  expect(_id).toBe(0);
  expect(Object.keys(fields).sort()).toEqual(Object.keys(doc).sort());
  expect(PROJECTIONS[name]).not.toHaveProperty("updatedAt");
  expect(PROJECTIONS[name]).not.toHaveProperty("updatedBy");
});
