import { beforeEach, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";
import type { Catalog } from "@/data/types";

vi.mock("@/server/catalog", () => ({ loadCatalog: vi.fn() }));
const cacheSpy = vi.hoisted(() => vi.fn((fn: unknown) => fn));
vi.mock("next/cache", () => ({ unstable_cache: cacheSpy }));

import { loadCatalog } from "@/server/catalog";
import { getBuilding, listUnits } from "@/data";

// Captured at import: the module calls unstable_cache once, and the config clears mocks between tests.
const cacheArgs = [...cacheSpy.mock.calls[0]];

const mock: Catalog = { project, buildings, unitTypes, units };

beforeEach(() => {
  vi.mocked(loadCatalog).mockReset().mockResolvedValue(mock);
});

it("caches the catalog under its tag and expires it after 60 s", () => {
  expect(cacheArgs).toEqual([loadCatalog, ["catalog"], { tags: ["catalog"], revalidate: 60 }]);
});

it("serves accessors from the loaded catalog", async () => {
  expect((await listUnits({ status: "sold" })).every((u) => u.status === "sold")).toBe(true);
  expect(await getBuilding("zzz")).toBeUndefined();
  expect(loadCatalog).toHaveBeenCalled();
});

it("never throws on drifted data: a unit whose type is missing is skipped", async () => {
  vi.mocked(loadCatalog).mockResolvedValue({ ...mock, units: [...mock.units, { code: "Z1A", building: "a", floor: 1, type: "gone", status: "available" }] });
  expect((await listUnits({})).some((u) => u.code === "Z1A")).toBe(false);
});
