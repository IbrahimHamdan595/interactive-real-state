import { buildings, project, unitTypes, units } from "./mock.ts";
import type { Building, Catalog, FloorSummary, Project, Unit, UnitFilter, UnitRow, UnitType } from "./types.ts";
import * as c from "./catalog.ts";

// Plan 3 swaps the mock for MongoDB behind these same functions.
const catalog: Catalog = { project, buildings, unitTypes, units };

export async function getProject(): Promise<Project> {
  return c.projectOf(catalog);
}

export async function listBuildings(): Promise<Building[]> {
  return c.listBuildingsIn(catalog);
}

export async function getBuilding(slug: string): Promise<Building | undefined> {
  return c.buildingIn(catalog, slug);
}

export async function listFloorSummaries(building: string): Promise<FloorSummary[]> {
  return c.floorSummariesIn(catalog, building);
}

export async function getUnitType(building: string, type: string): Promise<UnitType | undefined> {
  return c.unitTypeIn(catalog, building, type);
}

export async function getUnit(code: string): Promise<Unit | undefined> {
  return c.unitIn(catalog, code);
}

export async function unitForResidence(building: string, type: string, code: string): Promise<Unit | undefined> {
  return c.unitForResidenceIn(catalog, building, type, code);
}

export async function listUnits(filter: UnitFilter): Promise<UnitRow[]> {
  return c.listUnitsIn(catalog, filter);
}

export async function availableCount(building: string): Promise<number> {
  return c.availableCountIn(catalog, building);
}
