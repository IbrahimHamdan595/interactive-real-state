import { describe, expect, it } from "vitest";
import { alertLabel, csvCell, leadsCsv, parseLeadFilter, type LeadRow } from "@/lib/leads";

describe("parseLeadFilter", () => {
  it("keeps valid values and drops invalid ones", () => {
    expect(parseLeadFilter({ from: "2026-12-01", to: "2026-02-30", building: "a", unit: "a-0703", visit: "video", x: "1" })).toEqual({
      from: "2026-12-01", building: "a", unit: "A-0703", visitType: "video",
    });
  });
  it("drops array values and bad shapes", () => {
    expect(parseLeadFilter({ from: ["2026-12-01", "2026-12-02"], building: "A B", unit: "x".repeat(21), visit: "phone" })).toEqual({});
  });
});

describe("parseLeadFilter impossible dates", () => {
  it("drops them without throwing", () => {
    expect(parseLeadFilter({ from: "2026-13-01", to: "2026-01-32" })).toEqual({});
    expect(parseLeadFilter({ from: "2026-00-10" })).toEqual({});
  });
});

describe("csvCell", () => {
  it("neutralises formulas and doubles quotes", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("-1")).toBe(`"'-1"`);
  });
  it("leaves a raw value alone", () => {
    expect(csvCell("+9613123456", true)).toBe(`"+9613123456"`);
  });
});

const state = { sentAt: null, attempts: 2, lastTryAt: new Date("2026-12-09T10:00:00Z"), lastError: null };
const row: LeadRow & { ipHash?: string } = {
  project: "p", building: "a", unit: "A-0703", name: "سامي", phone: "+96170123456", preferredDate: "2026-12-20", visitType: "onsite",
  locale: "ar", device: "mobile", utm: { source: "=HYPERLINK(\"x\")", medium: "cpc" }, ipHash: "deadbeef".repeat(8),
  alerts: { email: state, whatsapp: null }, alertFailed: false, createdAt: new Date("2026-12-09T10:00:00Z"), verified: true,
};

describe("leadsCsv", () => {
  const csv = leadsCsv([row]);
  const lines = csv.split("\r\n");
  it("starts with the BOM and the exact header", () => {
    expect(lines[0]).toBe(
      "﻿received_utc,name,phone,building,unit,preferred_date,visit_type,locale,device,utm_source,utm_medium,utm_campaign,utm_term,utm_content,email_alert,whatsapp_alert,verified",
    );
  });
  it("keeps Arabic, writes the phone raw, never writes ipHash", () => {
    expect(lines[1]).toContain(`"سامي","+96170123456"`);
    expect(csv).not.toContain(row.ipHash as string);
  });
  it("prefixes a UTM value that starts with =", () => {
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it("writes alert labels", () => {
    expect(lines[1]).toMatch(/"Pending \(2 tries\)","Off","yes"$/);
  });
  it("writes verified as yes or no, and yes when the field is missing", () => {
    const last = (r: LeadRow) => leadsCsv([r]).split("\r\n")[1].split(",").pop();
    expect(last({ ...row, verified: false })).toBe(`"no"`);
    const { verified: _v, ...old } = row;
    expect(last(old as LeadRow)).toBe(`"yes"`);
  });
});

describe("alertLabel", () => {
  it.each([
    [null, "Off"],
    [{ ...state, sentAt: new Date() }, "Sent"],
    [{ ...state, attempts: 10 }, "Failed"],
    [{ ...state, attempts: 1 }, "Pending (1 try)"],
    [{ ...state, attempts: 3 }, "Pending (3 tries)"],
  ])("%j", (s, label) => expect(alertLabel(s)).toBe(label));
});
