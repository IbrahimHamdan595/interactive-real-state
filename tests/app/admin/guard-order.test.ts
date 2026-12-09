import { beforeEach, expect, it, vi } from "vitest";
import { buildings, project, unitTypes, units } from "@/data/mock";

const t = vi.hoisted(() => ({ log: [] as string[], deny: false, role: "owner" }));

vi.mock("@/app/admin/guard", () => {
  const check = async () => {
    t.log.push("guard");
    if (t.deny) throw new Error("NEXT_NOT_FOUND");
    return { email: "o@x.co", role: t.role };
  };
  return { adminStaff: check, requireRole: check };
});
vi.mock("@/data", () => ({
  getCatalog: async () => (t.log.push("read"), { project, buildings, unitTypes, units }),
  getProject: async () => (t.log.push("read"), project),
}));
vi.mock("@/server/recipients", () => ({ readRecipients: async () => (t.log.push("read", "recipients"), { emails: [], whatsappNumbers: [] }) }));
vi.mock("@/server/db", () => ({ withDb: async (fn: (db: unknown) => unknown) => fn({}) }));
vi.mock("@/server/leads", () => ({ listLeads: async () => (t.log.push("read"), []) }));
vi.mock("@/server/staff", () => ({ listStaff: async () => (t.log.push("read"), []) }));
// next/font needs the Next compiler.
vi.mock("@/app/fonts", () => ({ fontVariables: "" }));

import AdminLayout from "@/app/admin/layout";
import AdminPage from "@/app/admin/page";
import CompoundPage from "@/app/admin/compound/page";
import BuildingsPage from "@/app/admin/buildings/page";
import BuildingPage from "@/app/admin/buildings/[building]/page";
import LeadsPage from "@/app/admin/leads/page";
import UsersPage from "@/app/admin/users/page";
import UnitTypePage from "@/app/admin/buildings/[building]/types/[type]/page";

// Every later task adds its pages here.
const rows: [string, () => unknown][] = [
  ["admin layout", () => AdminLayout({ children: null } as never)],
  ["units page", () => AdminPage({ searchParams: Promise.resolve({}) } as never)],
  ["compound page", () => CompoundPage()],
  ["buildings page", () => BuildingsPage()],
  ["building page", () => BuildingPage({ params: Promise.resolve({ building: "a" }) } as never)],
  ["unit type page", () => UnitTypePage({ params: Promise.resolve({ building: "a", type: "a1" }) } as never)],
  ["leads page", () => LeadsPage({ searchParams: Promise.resolve({}) } as never)],
  ["users page", () => UsersPage()],
];

beforeEach(() => {
  t.log = [];
  t.deny = false;
  t.role = "owner";
});

it.each(rows)("%s checks staff before any read", async (_, call) => {
  await call();
  expect(t.log[0]).toBe("guard");
});

it.each(rows)("%s reads nothing for a denied request", async (_, call) => {
  t.deny = true;
  await expect(call()).rejects.toThrow("NEXT_NOT_FOUND");
  expect(t.log).not.toContain("read");
});

it("compound page reads the alert recipients for the owner only", async () => {
  await CompoundPage();
  expect(t.log).toContain("recipients");
  t.log = [];
  t.role = "editor";
  await CompoundPage();
  expect(t.log).not.toContain("recipients");
});
