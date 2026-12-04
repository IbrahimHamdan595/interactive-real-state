import type { Status, UnitFilter } from "@/data/types";

export const STATUSES: Status[] = ["available", "reserved", "sold"];
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const int = (v: string | undefined) => (v !== undefined && /^\d+$/.test(v) ? Number(v) : undefined);

// Pure: `known` is the list of published building slugs. Anything invalid is dropped.
export function parseFilters(sp: Record<string, string | string[] | undefined>, known: string[]): UnitFilter {
  const f: UnitFilter = {};
  const building = first(sp.building);
  if (building && known.includes(building)) f.building = building;
  const bedrooms = int(first(sp.bedrooms));
  if (bedrooms !== undefined && bedrooms >= 1 && bedrooms <= 9) f.bedrooms = bedrooms;
  let min = int(first(sp.floorMin));
  let max = int(first(sp.floorMax));
  if (min === 0) min = undefined;
  if (max === 0) max = undefined;
  if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
  if (min !== undefined) f.floorMin = min;
  if (max !== undefined) f.floorMax = max;
  const status = first(sp.status) as Status | undefined;
  if (status && STATUSES.includes(status)) f.status = status;
  return f;
}
