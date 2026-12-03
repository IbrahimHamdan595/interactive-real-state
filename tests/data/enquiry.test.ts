import { beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({}) as { ENQUIRY_DEMO?: string });
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env }) }));

import { submitEnquiry } from "@/data/enquiry";

const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
const form = (over: Record<string, string> = {}) => {
  const f = new FormData();
  const base = { name: "Rana", countryCode: "+961", phone: "70 123 456", date: day(2), visitType: "onsite", unit: "A7A", ...over };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
};
const idle = { status: "idle" } as const;

beforeEach(() => {
  delete env.ENQUIRY_DEMO;
});

describe("submitEnquiry", () => {
  it("reports sent with the demo flag", async () => {
    env.ENQUIRY_DEMO = "1";
    expect(await submitEnquiry(idle, form())).toEqual({ status: "sent", unit: "A7A", date: day(2) });
  });
  it("reports unavailable without the flag", async () => {
    expect(await submitEnquiry(idle, form())).toEqual({ status: "unavailable" });
  });
  it("reports unavailable for any flag value but 1", async () => {
    env.ENQUIRY_DEMO = "true";
    expect(await submitEnquiry(idle, form())).toEqual({ status: "unavailable" });
  });
  it("rejects an invalid form whatever the flag says", async () => {
    for (const flag of ["1", undefined]) {
      env.ENQUIRY_DEMO = flag;
      expect(await submitEnquiry(idle, form({ name: " " }))).toEqual({ status: "invalid", errors: ["name"] });
    }
  });
  it("treats a missing or non-text field as invalid", async () => {
    const f = form();
    f.delete("phone");
    f.set("name", new File(["x"], "x.txt"));
    expect(await submitEnquiry(idle, f)).toEqual({ status: "invalid", errors: ["name", "phone"] });
  });
});
