import { buildings, project, unitTypes, units } from "./mock.ts";
import type { Building, FloorSummary, Project, Unit, UnitFilter, UnitRow, UnitType } from "./types.ts";

// Plan 3 swaps the mock for MongoDB behind these same functions.
const published = (slug: string) => buildings.find((b) => b.slug === slug && b.published);

export async function getProject(): Promise<Project> {
  return project;
}

export async function listBuildings(): Promise<Building[]> {
  return [...buildings].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getBuilding(slug: string): Promise<Building | undefined> {
  return buildings.find((b) => b.slug === slug);
}

export async function listFloorSummaries(building: string): Promise<FloorSummary[]> {
  const b = published(building);
  if (!b) return [];
  return [...b.floors]
    .sort((x, y) => y.number - x.number)
    .map((floor) => {
      const us = units
        .filter((u) => u.building === building && u.floor === floor.number)
        .sort((x, y) => x.code.localeCompare(y.code))
        .map((u) => {
          const t = unitTypes.find((x) => x.slug === u.type)!;
          return { ...u, typeName: t.name, cutaway: t.cutaway }; // cutaway: unit rows preload it on hover
        });
      return { floor, units: us, available: us.filter((u) => u.status === "available").length };
    });
}

export async function getUnitType(building: string, type: string): Promise<UnitType | undefined> {
  if (!published(building)) return undefined;
  return unitTypes.find((t) => t.building === building && t.slug === type);
}

export async function getUnit(code: string): Promise<Unit | undefined> {
  const u = units.find((x) => x.code === code);
  return u && published(u.building) ? u : undefined;
}

export async function unitForResidence(building: string, type: string, code: string): Promise<Unit | undefined> {
  const u = await getUnit(code);
  return u && u.building === building && u.type === type ? u : undefined;
}

export async function listUnits(filter: UnitFilter): Promise<UnitRow[]> {
  const rows: UnitRow[] = [];
  for (const u of units) {
    const b = published(u.building);
    const t = unitTypes.find((x) => x.slug === u.type)!;
    if (!b) continue;
    if (filter.building !== undefined && u.building !== filter.building) continue;
    if (filter.bedrooms !== undefined && t.bedrooms !== filter.bedrooms) continue;
    if (filter.floorMin !== undefined && u.floor < filter.floorMin) continue;
    if (filter.floorMax !== undefined && u.floor > filter.floorMax) continue;
    if (filter.status !== undefined && u.status !== filter.status) continue;
    rows.push({ ...u, buildingName: b.name, typeName: t.name, bedrooms: t.bedrooms, baths: t.baths, areaSqm: t.areaSqm });
  }
  return rows.sort((x, y) => x.building.localeCompare(y.building) || y.floor - x.floor || x.code.localeCompare(y.code));
}

export async function availableCount(building: string): Promise<number> {
  return (await listFloorSummaries(building)).reduce((n, f) => n + f.available, 0);
}
