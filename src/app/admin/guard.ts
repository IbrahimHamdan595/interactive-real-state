import { cache } from "react";
import { notFound } from "next/navigation";
import { AccessDenied, requireStaff, type Role } from "@/server/auth";

// Layout and page both call this: a layout doesn't stop its page rendering (Next's authentication guide, "Layouts and auth checks"),
// and a soft navigation re-renders the page alone. cache() keeps it to one users lookup per request.
// AccessDenied is a 404; anything else (AdminUnavailable) goes to the error boundary.
export const adminStaff = cache(() =>
  requireStaff(["owner", "sales", "editor"]).catch((e) => {
    if (e instanceof AccessDenied) notFound();
    throw e;
  }),
);

export async function requireRole(roles: Role[]) {
  const staff = await adminStaff();
  if (!roles.includes(staff.role)) notFound();
  return staff;
}
