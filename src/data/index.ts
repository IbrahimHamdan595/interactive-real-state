import { cache } from "react";
import { unstable_cache } from "next/cache";
import { loadCatalog } from "@/server/catalog";
import type { Building, FloorSummary, Project, Unit, UnitFilter, UnitRow, UnitType } from "./types.ts";
import * as c from "./catalog.ts";

// unstable_cache keeps the catalog across requests until an admin save calls updateTag("catalog").
// revalidate: 60 bounds staleness when a tag write is lost or the data changes outside the admin.
// React cache shares one read per request, so a cold cache opens one Mongo connection, not one per accessor.
export const getCatalog = cache(unstable_cache(loadCatalog, ["catalog"], { tags: ["catalog"], revalidate: 60 }));

export async function getProject(): Promise<Project> {
  return c.projectOf(await getCatalog());
}

export async function listBuildings(): Promise<Building[]> {
  return c.listBuildingsIn(await getCatalog());
}

export async function getBuilding(slug: string): Promise<Building | undefined> {
  return c.buildingIn(await getCatalog(), slug);
}

export async function listFloorSummaries(building: string): Promise<FloorSummary[]> {
  return c.floorSummariesIn(await getCatalog(), building);
}

export async function getUnitType(building: string, type: string): Promise<UnitType | undefined> {
  return c.unitTypeIn(await getCatalog(), building, type);
}

export async function getUnit(code: string): Promise<Unit | undefined> {
  return c.unitIn(await getCatalog(), code);
}

export async function unitForResidence(building: string, type: string, code: string): Promise<Unit | undefined> {
  return c.unitForResidenceIn(await getCatalog(), building, type, code);
}

export async function listUnits(filter: UnitFilter): Promise<UnitRow[]> {
  return c.listUnitsIn(await getCatalog(), filter);
}

export async function availableCount(building: string): Promise<number> {
  return c.availableCountIn(await getCatalog(), building);
}
