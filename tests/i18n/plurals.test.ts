import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import ar from "../../messages/ar.json";

const count = (locale: "en" | "ar", messages: Record<string, string>, n: number) =>
  createTranslator({ locale, messages })("residences_count" as never, { count: n } as never);

describe("residences_count plurals", () => {
  it("en", () =>
    expect([0, 1, 2, 5, 11].map((n) => count("en", en, n))).toEqual(["No residences", "1 residence", "2 residences", "5 residences", "11 residences"]));
  it("ar zero/one/two/few/many", () =>
    expect([0, 1, 2, 5, 11].map((n) => count("ar", ar, n))).toEqual(["لا وحدات", "وحدة واحدة", "وحدتان", "5 وحدات", "11 وحدة"]));
});
