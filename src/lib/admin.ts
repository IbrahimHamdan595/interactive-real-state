import type { Status } from "@/data/types";
import { STATUSES } from "./filters";

// Pure: `knownCodes` comes from the catalog, so only real units and the three statuses get through.
export function parseStatusUpdate(form: FormData, knownCodes: Set<string>): { ok: true; code: string; status: Status } | { ok: false } {
  const code = form.get("code");
  const status = STATUSES.find((s) => s === form.get("status"));
  return typeof code === "string" && knownCodes.has(code) && status ? { ok: true, code, status } : { ok: false };
}
