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

import { loadCatalog } from "@/server/catalog";

beforeEach(() => {
  store.docs = { projects: [project], buildings, unitTypes, units };
  store.finds = [];
  store.opens = 0;
});

it("reads the four collections in one withDb call, without _id, and only the unit fields the site uses", async () => {
  await expect(loadCatalog()).resolves.toEqual({ project, buildings, unitTypes, units });
  expect(store.opens).toBe(1);
  expect(store.finds).toEqual(
    ["projects", "buildings", "unitTypes", "units"].map((name) => [
      name,
      {},
      { projection: name === "units" ? { _id: 0, code: 1, building: 1, floor: 1, type: 1, status: 1 } : { _id: 0 } },
    ]),
  );
});

it("fails when the project is missing", async () => {
  store.docs.projects = [];
  await expect(loadCatalog()).rejects.toThrow("catalog has no project");
});
