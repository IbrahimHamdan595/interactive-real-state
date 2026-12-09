import type { Building, Catalog, FloorSummary, Project, Unit, UnitFilter, UnitRow, UnitType } from "./types.ts";

// Pure reads over one loaded catalog; `@/data` wraps each with the cached catalog.
// Live data can drift (a unit whose type was deleted), so a missing link skips the unit instead of throwing.
const published = (c: Catalog, slug: string) => c.buildings.find((b) => b.slug === slug && b.published);
const typeOf = (c: Catalog, u: Unit) => c.unitTypes.find((x) => x.building === u.building && x.slug === u.type);

export function projectOf(c: Catalog): Project {
  return c.project;
}

// A coming-soon building shows only its name, so its render and outlines stay off the wire.
export const forVisitor = (b: Building): Building => (b.published ? b : { ...b, tower: null, floors: [] });

export function listBuildingsIn(c: Catalog): Building[] {
  return [...c.buildings].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function buildingIn(c: Catalog, slug: string): Building | undefined {
  return c.buildings.find((b) => b.slug === slug);
}

export function floorSummariesIn(c: Catalog, building: string): FloorSummary[] {
  const b = published(c, building);
  if (!b) return [];
  return b.floors
    .filter((f) => f.d !== "") // not drawn yet
    .sort((x, y) => y.number - x.number)
    .map((floor) => {
      const us = c.units
        .filter((u) => u.building === building && u.floor === floor.number)
        .sort((x, y) => x.code.localeCompare(y.code))
        .flatMap((u) => {
          const t = typeOf(c, u);
          return t ? [{ ...u, typeName: t.name, cutaway: t.cutaway }] : []; // cutaway: unit rows preload it on hover
        });
      return { floor, units: us, available: us.filter((u) => u.status === "available").length };
    });
}

export function unitTypeIn(c: Catalog, building: string, type: string): UnitType | undefined {
  if (!published(c, building)) return undefined;
  return c.unitTypes.find((t) => t.building === building && t.slug === type);
}

export function unitIn(c: Catalog, code: string): Unit | undefined {
  const u = c.units.find((x) => x.code === code);
  return u && published(c, u.building) ? u : undefined;
}

export function unitForResidenceIn(c: Catalog, building: string, type: string, code: string): Unit | undefined {
  const u = unitIn(c, code);
  return u && u.building === building && u.type === type ? u : undefined;
}

export function listUnitsIn(c: Catalog, filter: UnitFilter, includeUnpublished = false): UnitRow[] {
  const rows: UnitRow[] = [];
  for (const u of c.units) {
    const b = includeUnpublished ? buildingIn(c, u.building) : published(c, u.building);
    const t = typeOf(c, u);
    if (!b || !t) continue;
    if (filter.building !== undefined && u.building !== filter.building) continue;
    if (filter.bedrooms !== undefined && t.bedrooms !== filter.bedrooms) continue;
    if (filter.floorMin !== undefined && u.floor < filter.floorMin) continue;
    if (filter.floorMax !== undefined && u.floor > filter.floorMax) continue;
    if (filter.status !== undefined && u.status !== filter.status) continue;
    rows.push({ ...u, buildingName: b.name, typeName: t.name, bedrooms: t.bedrooms, baths: t.baths, areaSqm: t.areaSqm });
  }
  return rows.sort((x, y) => x.building.localeCompare(y.building) || y.floor - x.floor || x.code.localeCompare(y.code));
}

export function availableCountIn(c: Catalog, building: string): number {
  return floorSummariesIn(c, building).reduce((n, f) => n + f.available, 0);
}
