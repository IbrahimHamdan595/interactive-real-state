import type { Role } from "@/server/auth";

// Later tasks append their pages here.
export const ADMIN_NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: "/admin", label: "Units", roles: ["owner", "sales", "editor"] },
  { href: "/admin/leads", label: "Leads", roles: ["owner", "sales"] },
  { href: "/admin/compound", label: "Compound", roles: ["owner", "editor"] },
  { href: "/admin/buildings", label: "Buildings", roles: ["owner", "editor"] },
  { href: "/admin/users", label: "Users", roles: ["owner"] },
];
