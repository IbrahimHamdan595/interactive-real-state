import { expect, it } from "vitest";
import { parseStaffInput } from "@/lib/staff";

it("trims and lower-cases the email", () => {
  expect(parseStaffInput(" Sam@X.co ", "sales")).toEqual({ email: "sam@x.co", role: "sales" });
});

it.each([
  ["no at sign", "no-at", "sales"],
  ["an unknown role", "sam@x.co", "admin"],
  ["a missing role", "sam@x.co", null],
  ["a non-string email", 5, "owner"],
])("rejects %s", (_, email, role) => {
  expect(parseStaffInput(email, role)).toBeNull();
});
