import { describe, expect, it } from "vitest";
import { splitCodes, validateEnquiry } from "@/lib/enquiry";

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
