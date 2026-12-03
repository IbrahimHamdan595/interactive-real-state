import { beforeEach, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";
import type { Catalog } from "@/data/types";

vi.mock("@/server/catalog", () => ({ loadCatalog: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

import { loadCatalog } from "@/server/catalog";
import { getBuilding, listUnits } from "@/data";

const mock: Catalog = { project, buildings, unitTypes, units };

beforeEach(() => {
  vi.mocked(loadCatalog).mockReset().mockResolvedValue(mock);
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
