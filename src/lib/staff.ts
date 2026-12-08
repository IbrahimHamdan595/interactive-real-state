import type { Role } from "../server/auth.ts";

export const ROLES: Role[] = ["owner", "sales", "editor"];

// Trims and lower-cases the email; null for anything that isn't an email and one of the three roles.
export function parseStaffInput(email: unknown, role: unknown): { email: string; role: Role } | null {
  const e = typeof email === "string" ? email.trim().toLowerCase() : "";
  const r = ROLES.find((x) => x === role);
  return r && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? { email: e, role: r } : null;
}
