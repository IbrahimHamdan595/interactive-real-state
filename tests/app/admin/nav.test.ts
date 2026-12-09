import { expect, it } from "vitest";
import { ADMIN_NAV } from "@/app/admin/nav";

it("lists Leads after Units for owner and sales, never for editor", () => {
  expect(ADMIN_NAV[1]).toEqual({ href: "/admin/leads", label: "Leads", roles: ["owner", "sales"] });
  expect(ADMIN_NAV.filter((i) => i.roles.includes("editor")).map((i) => i.label)).not.toContain("Leads");
});
