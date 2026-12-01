import { describe, it, expect } from "vitest";
import en from "../../messages/en.json";
import ar from "../../messages/ar.json";

describe("message files", () => {
  it("en and ar have the same keys", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
  it("are flat: every value is a non-empty string", () => {
    for (const file of [en, ar]) {
      for (const value of Object.values(file)) {
        expect(typeof value).toBe("string");
        expect((value as string).trim()).not.toBe("");
      }
    }
  });
  it("have no key containing a dot", () => {
    for (const key of Object.keys(en)) expect(key).not.toContain(".");
  });
});
