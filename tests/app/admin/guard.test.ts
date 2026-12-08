import { beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ next: (async () => ({ email: "a@x.co", role: "owner" })) as () => Promise<unknown>, calls: 0 }));

vi.mock("@/server/auth", () => {
  class AccessDenied extends Error {}
  class AdminUnavailable extends Error {
    name = "AdminUnavailable";
  }
  return {
    AccessDenied,
    AdminUnavailable,
    requireStaff: async () => {
      auth.calls++;
      return auth.next();
    },
  };
});
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
// cache() only dedupes inside a React request; a passthrough keeps each call independent.
vi.mock("react", () => ({ cache: <T,>(fn: T) => fn }));

import { AccessDenied, AdminUnavailable } from "@/server/auth";
import { adminStaff, requireRole } from "@/app/admin/guard";

beforeEach(() => {
  auth.calls = 0;
});

it("turns AccessDenied into notFound", async () => {
  auth.next = async () => {
    throw new AccessDenied();
  };
  await expect(adminStaff()).rejects.toThrow("NEXT_NOT_FOUND");
});

it("rethrows AdminUnavailable to the error boundary", async () => {
  auth.next = async () => {
    throw new AdminUnavailable();
  };
  await expect(adminStaff()).rejects.toMatchObject({ name: "AdminUnavailable" });
});

it("requireRole gives a role that is not listed a notFound", async () => {
  auth.next = async () => ({ email: "s@x.co", role: "sales" });
  await expect(requireRole(["owner"])).rejects.toThrow("NEXT_NOT_FOUND");
});

it("requireRole resolves to the staff for a listed role, with one users lookup", async () => {
  auth.next = async () => ({ email: "o@x.co", role: "owner" });
  await expect(requireRole(["owner"])).resolves.toEqual({ email: "o@x.co", role: "owner" });
  expect(auth.calls).toBe(1);
});
