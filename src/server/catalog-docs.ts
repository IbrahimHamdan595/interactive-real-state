// Relative .ts imports: scripts/seed.ts runs this under plain Node, which has no "@/" alias.
import type { Building, Catalog, Project, Unit, UnitType } from "../data/types.ts";

// Plain copies, so the driver can never add an _id to the shared mock objects.
export function catalogDocs(c: Catalog): { projects: Project[]; buildings: Building[]; unitTypes: UnitType[]; units: Unit[] } {
  return {
    projects: [{ ...c.project }],
    buildings: c.buildings.map((b) => ({ ...b })),
    unitTypes: c.unitTypes.map((t) => ({ ...t })),
    units: c.units.map((u) => ({ ...u })),
  };
}
