import type { Building, Catalog, Project, Unit, UnitType } from "../data/types.ts";
import { withDb } from "./db.ts";

// Explicit field lists so admin-only fields (updatedAt, updatedBy) never reach the browser.
const fields = (...names: string[]): Record<string, 0 | 1> => ({ _id: 0, ...Object.fromEntries(names.map((n) => [n, 1 as const])) });
export const PROJECTIONS = {
  projects: fields("slug", "name", "city", "description", "whatsappNumber", "aerial", "buildingPaths"),
  buildings: fields("slug", "name", "published", "sortOrder", "tower", "floors"),
  unitTypes: fields("slug", "building", "name", "bedrooms", "baths", "areaSqm", "description", "cutaway", "rooms"),
  units: fields("code", "building", "floor", "type", "status"),
} satisfies Record<string, Record<string, 0 | 1>>;

// One connection for the whole catalog; `@/data` caches the result under the "catalog" tag.
export async function loadCatalog(): Promise<Catalog> {
  return withDb(async (db) => {
    const all = <T>(name: keyof typeof PROJECTIONS) =>
      db.collection(name).find({}, { projection: PROJECTIONS[name] }).toArray() as Promise<T[]>;
    const [projects, buildings, unitTypes, units] = await Promise.all([
      all<Project>("projects"),
      all<Building>("buildings"),
      all<UnitType>("unitTypes"),
      all<Unit>("units"),
    ]);
    const project = projects[0];
    if (!project) throw new Error("catalog has no project");
    return { project, buildings, unitTypes, units };
  });
}
