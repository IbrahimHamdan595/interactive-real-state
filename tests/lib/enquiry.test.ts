import { describe, expect, it } from "vitest";
import { cleanUtm, deviceClass, splitCodes, utmFromSearch, validateEnquiry } from "@/lib/enquiry";

const today = new Date("2026-12-10T12:00:00Z");
const ok = { name: "Rana", countryCode: "+961", phone: "70 123 456", date: "2026-12-12", visitType: "onsite" };

describe("validateEnquiry", () => {
  it("accepts a valid enquiry and normalises the phone", () =>
    expect(validateEnquiry(ok, today)).toMatchObject({ ok: true, value: { e164: "+96170123456" } }));
  it("rejects an empty name", () => expect(validateEnquiry({ ...ok, name: "  " }, today)).toEqual({ ok: false, errors: ["name"] }));
  it("rejects letters in the phone", () => expect(validateEnquiry({ ...ok, phone: "70abc" }, today)).toEqual({ ok: false, errors: ["phone"] }));
  it("rejects an unknown country code", () => expect(validateEnquiry({ ...ok, countryCode: "+999" }, today)).toEqual({ ok: false, errors: ["phone"] }));
  it("rejects a past date", () => expect(validateEnquiry({ ...ok, date: "2026-12-09" }, today)).toEqual({ ok: false, errors: ["date"] }));
  it("rejects a date beyond six months", () => expect(validateEnquiry({ ...ok, date: "2027-06-11" }, today)).toEqual({ ok: false, errors: ["date"] }));
  it("accepts the last day of the window", () => expect(validateEnquiry({ ...ok, date: "2027-06-10" }, today).ok).toBe(true));
  it("accepts today", () => expect(validateEnquiry({ ...ok, date: "2026-12-10" }, today).ok).toBe(true));
  it("rejects an impossible calendar date", () => expect(validateEnquiry({ ...ok, date: "2026-12-32" }, today)).toEqual({ ok: false, errors: ["date"] }));
  it("rejects an unknown visit type", () => expect(validateEnquiry({ ...ok, visitType: "drone" }, today)).toEqual({ ok: false, errors: ["visitType"] }));
  it("reports every bad field at once", () =>
    expect(validateEnquiry({ ...ok, name: "", phone: "1", date: "x" }, today)).toEqual({ ok: false, errors: ["name", "phone", "date"] }));
  it("rejects a name over 100 characters", () => expect(validateEnquiry({ ...ok, name: "a".repeat(101) }, today)).toEqual({ ok: false, errors: ["name"] }));
  it("drops a trunk zero from the phone", () =>
    expect(validateEnquiry({ ...ok, phone: "03-123-456" }, today)).toMatchObject({ ok: true, value: { e164: "+9613123456" } }));
  it("rejects a name with a newline, a tab or a bidi override", () => {
    for (const name of ["Ali\nBcc: x", "Ali\tX", "Ali\u202Eevil"]) expect(validateEnquiry({ ...ok, name }, today)).toEqual({ ok: false, errors: ["name"] });
    expect(validateEnquiry({ ...ok, name: "علي حسن" }, today).ok).toBe(true);
  });
  it("keeps a well-formed unit and drops a malformed one", () => {
    expect(validateEnquiry({ ...ok, unit: "A7A" }, today)).toMatchObject({ ok: true, value: { unit: "A7A" } });
    expect(validateEnquiry({ ...ok, unit: "<b>x" }, today)).toMatchObject({ ok: true, value: { unit: undefined } });
  });
});

describe("splitCodes", () => {
  it("separates tokens that hold digits so they can render left to right", () =>
    expect(splitCodes("Building A · Floor 7 · A7A · Type A1")).toEqual([
      { text: "Building A · Floor ", ltr: false },
      { text: "7", ltr: true },
      { text: " · ", ltr: false },
      { text: "A7A", ltr: true },
      { text: " · Type ", ltr: false },
      { text: "A1", ltr: true },
    ]));
  it("keeps text without codes whole", () => expect(splitCodes("Building C")).toEqual([{ text: "Building C", ltr: false }]));
});

describe("deviceClass", () => {
  const cases: [string, string, string][] = [
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1", "mobile"],
    ["Android phone", "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36", "mobile"],
    ["Android tablet", "Mozilla/5.0 (Linux; Android 14; SM-X700) AppleWebKit/537.36 Chrome/120.0 Safari/537.36", "tablet"],
    ["iPad", "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1", "tablet"],
    ["macOS Chrome", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36", "desktop"],
    ["empty", "", "desktop"],
  ];
  it.each(cases)("%s", (_n, ua, want) => expect(deviceClass(ua)).toBe(want));
});

describe("cleanUtm", () => {
  it("keeps known string keys, trimmed, and drops the rest", () =>
    expect(cleanUtm({ source: " google ", medium: "cpc", foo: "x", term: 5, content: "" })).toEqual({ source: "google", medium: "cpc" }));
  it("cuts a value to 100 characters", () => expect(cleanUtm({ campaign: "a".repeat(150) }).campaign).toHaveLength(100));
  it("drops a value with a control character", () => expect(cleanUtm({ source: "a\nb" })).toEqual({}));
  it("gives {} for a non-object", () => expect(cleanUtm(null)).toEqual({}));
});

describe("utmFromSearch", () => {
  it("reads utm_ params", () => expect(utmFromSearch("?utm_source=fb&utm_campaign=spring&x=1")).toEqual({ source: "fb", campaign: "spring" }));
});
