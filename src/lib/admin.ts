import type { Building, Status } from "@/data/types";
import { STATUSES } from "./filters";

// Pure: `knownCodes` comes from the catalog, so only real units and the three statuses get through.
export function parseStatusUpdate(form: FormData, knownCodes: Set<string>): { ok: true; code: string; status: Status } | { ok: false } {
  const code = form.get("code");
  const status = STATUSES.find((s) => s === form.get("status"));
  return typeof code === "string" && knownCodes.has(code) && status ? { ok: true, code, status } : { ok: false };
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// Any known building counts, published or not: staff set status before launch. A floor needs its building and must exist in it.
export function parseAdminFilters(sp: Record<string, string | string[] | undefined>, buildings: Building[]): { building?: string; floor?: number } {
  const b = buildings.find((x) => x.slug === first(sp.building));
  if (!b) return {};
  const raw = first(sp.floor);
  const floor = raw !== undefined && /^-?\d+$/.test(raw) ? Number(raw) : undefined;
  return floor !== undefined && b.floors.some((f) => f.number === floor) ? { building: b.slug, floor } : { building: b.slug };
}
