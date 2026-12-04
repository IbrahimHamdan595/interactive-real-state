import type { Building, Catalog, Project, Unit, UnitType } from "../data/types.ts";
import { withDb } from "./db.ts";

// One connection for the whole catalog; `@/data` caches the result under the "catalog" tag.
export async function loadCatalog(): Promise<Catalog> {
  return withDb(async (db) => {
    const all = <T>(name: string, projection: Record<string, 0 | 1> = { _id: 0 }) =>
      db.collection(name).find({}, { projection }).toArray() as Promise<T[]>;
    const [projects, buildings, unitTypes, units] = await Promise.all([
      all<Project>("projects"),
      all<Building>("buildings"),
      all<UnitType>("unitTypes"),
      // Units reach client components whole, so only the fields the site uses (not updatedAt etc.).
      all<Unit>("units", { _id: 0, code: 1, building: 1, floor: 1, type: 1, status: 1 }),
    ]);
    const project = projects[0];
    if (!project) throw new Error("catalog has no project");
    return { project, buildings, unitTypes, units };
  });
}
