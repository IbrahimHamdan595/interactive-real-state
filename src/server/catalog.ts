import type { Building, Catalog, Project, Unit, UnitType } from "../data/types.ts";
import { withDb } from "./db.ts";

// One connection for the whole catalog; `@/data` caches the result under the "catalog" tag.
export async function loadCatalog(): Promise<Catalog> {
  return withDb(async (db) => {
    const all = <T>(name: string) => db.collection(name).find({}, { projection: { _id: 0 } }).toArray() as Promise<T[]>;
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
