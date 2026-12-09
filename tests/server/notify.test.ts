import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LeadDoc } from "@/lib/leads";

type Doc = Record<string, unknown>;
const h = vi.hoisted(() => ({
  env: {} as Record<string, string>,
  lead: null as null | Doc,
  leads: [] as Doc[],
  project: null as null | Doc,
  modified: 1,
  updates: [] as unknown[][],
  finds: [] as unknown[],
  fail: false,
}));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: h.env }) }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) => {
    if (h.fail) throw new Error("db down");
    return fn({
      collection: (name: string) => ({
        findOne: async () => (name === "projects" ? h.project : h.lead),
        find: (f: unknown) => (h.finds.push(f), { limit: () => ({ toArray: async () => h.leads }) }),
        updateOne: async (...a: unknown[]) => (h.updates.push(a), { modifiedCount: h.modified }),
      }),
    });
  },
}));

import { alertConfig, deliverNewLead, emailMessage, retryAlerts, retryFilter, sendChannel, whatsappParams, type AlertConfig } from "@/server/notify";

const t0 = new Date("2026-12-09T10:00:00Z");
const st = (attempts = 1) => ({ sentAt: null, attempts, lastTryAt: t0, lastError: null });
const lead = (o: Partial<LeadDoc> = {}): LeadDoc => ({
  project: "p", building: "a", unit: "A-0703", name: "Ali Hassan", phone: "+96170123456", preferredDate: "2026-12-20",
  visitType: "onsite", locale: "en", device: "mobile", utm: {}, ipHash: "x", alerts: { email: st(), whatsapp: st() },
  alertFailed: false, createdAt: t0, verified: true, ...o,
});
const to = { emails: ["a@x.co", "b@x.co"], whatsappNumbers: ["+96170111111", "+96170222222"] };
const cfg: AlertConfig = { resendKey: "k", from: "Alerts <a@x.co>", siteUrl: "https://x.test", whatsapp: { token: "t", phoneId: "123", template: "lead_alert", lang: "en" } };
const ok = () => new Response("{}", { status: 200 });
const stub = (...rs: (Response | Error)[]) => {
  const fn = vi.fn(async () => {
    const r = rs.shift() ?? ok();
    if (r instanceof Error) throw r;
    return r;
  });
  return fn as unknown as typeof fetch & ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  h.env = { RESEND_API_KEY: "k", ALERT_FROM: "F <f@x.co>", SITE_URL: "https://x.test" };
  h.lead = lead() as unknown as Doc;
  h.leads = [];
  h.project = { alerts: to };
  h.modified = 1;
  h.updates = [];
  h.finds = [];
  h.fail = false;
  vi.unstubAllGlobals();
});

it("retryFilter is exact", () => {
  expect(retryFilter("email", new Date(1_000_000))).toEqual({
    "alerts.email.sentAt": null,
    "alerts.email.attempts": { $lt: 10 },
    "alerts.email.lastTryAt": { $lte: new Date(950_000) },
  });
});

describe("alertConfig", () => {
  it("whatsapp is null unless enabled", () => {
    expect(alertConfig({ WHATSAPP_ENABLED: "0" }).whatsapp).toBeNull();
  });
  it("reads whatsapp settings when on", () => {
    expect(alertConfig({ WHATSAPP_ENABLED: "1", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_ID: "9", WHATSAPP_TEMPLATE: "tpl", WHATSAPP_TEMPLATE_LANG: "ar", ALERT_FROM: "f", SITE_URL: "s", RESEND_API_KEY: "k" })).toEqual({
      resendKey: "k", from: "f", siteUrl: "s", whatsapp: { token: "t", phoneId: "9", template: "tpl", lang: "ar" },
    });
  });
  it("tolerates missing vars", () => {
    expect(alertConfig({})).toEqual({ resendKey: null, from: "", siteUrl: "", whatsapp: null });
  });
});

describe("sendChannel email", () => {
  it("posts to Resend", async () => {
    const f = stub();
    await expect(sendChannel("email", "abc", lead(), to, cfg, f)).resolves.toBeNull();
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ "Idempotency-Key": expect.stringMatching(/^lead-alert\/abc\/[0-9a-f]{16}$/), Authorization: "Bearer k" });
    const body = JSON.parse(init.body as string);
    expect(body.to).toEqual(to.emails);
    expect(body.text).toContain("Ali Hassan");
    expect(body.text).toContain("+96170123456");
    expect(body).not.toHaveProperty("html");
  });
  it("keys the send by the recipients and sender as sent", async () => {
    const key = async (t: typeof to, c = cfg, l = lead()) => {
      const f = stub();
      await sendChannel("email", "abc", l, t, c, f);
      return ((f.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>)["Idempotency-Key"];
    };
    const k = await key(to);
    expect(k.startsWith("lead-alert/abc/")).toBe(true);
    expect(await key({ ...to, emails: [...to.emails] })).toBe(k);
    expect(await key({ ...to, emails: ["a@x.co"] })).not.toBe(k);
    expect(await key(to, { ...cfg, from: "Other <o@x.co>" })).not.toBe(k);
    expect(await key(to, cfg, lead({ name: "Someone Else" }))).not.toBe(k);
  });
  it("maps 500, 409, throw", async () => {
    await expect(sendChannel("email", "a", lead(), to, cfg, stub(new Response("x", { status: 500 })))).resolves.toBe("http-500");
    await expect(sendChannel("email", "a", lead(), to, cfg, stub(new Response("x", { status: 409 })))).resolves.toBeNull();
    await expect(sendChannel("email", "a", lead(), to, cfg, stub(new Error("boom")))).resolves.toBe("network");
  });
  it("fails without calling fetch on config or recipients", async () => {
    const f = stub();
    await expect(sendChannel("email", "a", lead(), to, { ...cfg, resendKey: null }, f)).resolves.toBe("config");
    await expect(sendChannel("email", "a", lead(), { emails: [], whatsappNumbers: [] }, cfg, f)).resolves.toBe("no-recipients");
    expect(f).not.toHaveBeenCalled();
  });
});

describe("whatsappParams", () => {
  it("collapses whitespace", () => expect(whatsappParams(lead({ name: "Ali\n\n  Hassan" }))[0]).toBe("Ali Hassan"));
  it("labels an empty unit", () => expect(whatsappParams(lead({ unit: null, building: null }))[2]).toBe("No unit"));
  it("cuts to 200", () => expect(whatsappParams(lead({ name: "x".repeat(300) }))[0]).toHaveLength(200));
  it("lists values in order", () => expect(whatsappParams(lead())).toEqual(["Ali Hassan", "+96170123456", "A-0703 (a)", "2026-12-20", "On-site"]));
});

describe("sendChannel whatsapp", () => {
  it("sends one template per number and reports the first failure", async () => {
    const f = stub(ok(), new Response("x", { status: 400 }));
    await expect(sendChannel("whatsapp", "a", lead(), to, cfg, f)).resolves.toBe("http-400");
    expect(f).toHaveBeenCalledTimes(2);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://graph.facebook.com/v26.0/123/messages");
    const body = JSON.parse(init.body as string);
    expect(body.to).toBe("96170111111");
    expect(body.template.components[0].parameters[0]).toEqual({ type: "text", text: "Ali Hassan" });
  });
  it("does not treat a 409 as sent", async () => {
    await expect(sendChannel("whatsapp", "a", lead(), { emails: [], whatsappNumbers: ["+96170111111"] }, cfg, stub(new Response("x", { status: 409 })))).resolves.toBe("http-409");
  });
  it("needs config and numbers", async () => {
    const f = stub();
    await expect(sendChannel("whatsapp", "a", lead(), to, { ...cfg, whatsapp: { ...cfg.whatsapp!, token: null } }, f)).resolves.toBe("config");
    await expect(sendChannel("whatsapp", "a", lead(), { emails: [], whatsappNumbers: [] }, cfg, f)).resolves.toBe("no-recipients");
    expect(f).not.toHaveBeenCalled();
  });
});

describe("retryAlerts", () => {
  const withLead = (alerts: LeadDoc["alerts"]) => (h.leads = [{ ...lead({ alerts }), _id: "665f1c2e8f1b2a0012345678" }]);
  beforeEach(() => vi.stubGlobal("fetch", stub()));

  it("sends a claimed lead and records sentAt", async () => {
    withLead({ email: st(2), whatsapp: null });
    await expect(retryAlerts(t0)).resolves.toEqual({ tried: 1, sent: 1 });
    expect(h.updates[0][1]).toEqual({ $inc: { "alerts.email.attempts": 1 }, $set: { "alerts.email.lastTryAt": expect.any(Date) } });
    expect(h.updates[1][1]).toEqual({ $set: { "alerts.email.sentAt": expect.any(Date), "alerts.email.lastError": null } });
  });
  it("claims only an unsent lead at the attempt it read, stamped with the claim time", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(t0.getTime() + 90_000));
      withLead({ email: st(2), whatsapp: null });
      await retryAlerts(t0);
      expect(h.updates[0][0]).toEqual({ _id: "665f1c2e8f1b2a0012345678", "alerts.email.sentAt": null, "alerts.email.attempts": 2 });
      const set = (h.updates[0][1] as { $set: Record<string, Date> }).$set;
      expect(set["alerts.email.lastTryAt"]).toEqual(new Date(t0.getTime() + 90_000));
    } finally {
      vi.useRealTimers();
    }
  });
  it("sends nothing when the claim is lost", async () => {
    withLead({ email: st(2), whatsapp: null });
    h.modified = 0;
    await expect(retryAlerts(t0)).resolves.toEqual({ tried: 0, sent: 0 });
    expect(fetch).not.toHaveBeenCalled();
    expect(h.updates).toHaveLength(1);
  });
  it("marks alertFailed on the 10th attempt", async () => {
    vi.stubGlobal("fetch", stub(new Response("x", { status: 500 })));
    withLead({ email: st(9), whatsapp: null });
    await expect(retryAlerts(t0)).resolves.toEqual({ tried: 1, sent: 0 });
    expect(h.updates[1][1]).toEqual({ $set: { "alerts.email.lastError": "http-500", alertFailed: true } });
  });
  it("does not set alertFailed before the 10th", async () => {
    vi.stubGlobal("fetch", stub(new Response("x", { status: 500 })));
    withLead({ email: st(3), whatsapp: null });
    await retryAlerts(t0);
    expect(h.updates[1][1]).toEqual({ $set: { "alerts.email.lastError": "http-500" } });
  });
  it("never queries whatsapp when it is off", async () => {
    h.env.WHATSAPP_ENABLED = "0";
    await retryAlerts(t0);
    expect(h.finds).toEqual([retryFilter("email", t0)]);
  });
});

describe("deliverNewLead", () => {
  it("sends attempt 1 and records the outcome", async () => {
    vi.stubGlobal("fetch", stub());
    await deliverNewLead("665f1c2e8f1b2a0012345678");
    expect(h.updates.map((u) => u[1])).toEqual([
      { $set: { "alerts.email.sentAt": expect.any(Date), "alerts.email.lastError": null } },
      { $set: { "alerts.whatsapp.lastError": "config" } },
    ]);
  });
  it("never throws and logs a fixed message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.fail = true;
    await expect(deliverNewLead("665f1c2e8f1b2a0012345678")).resolves.toBeUndefined();
    expect(spy.mock.calls).toEqual([["alerts: deliver failed", "Error"]]);
    spy.mockRestore();
  });
});

it("emailMessage flags an unverified lead right after the title", () => {
  const line = "Unverified: Cloudflare's bot check did not finish for this visitor.";
  expect(emailMessage(lead({ verified: false }), "https://x.test").text.split("\n").slice(0, 4)).toEqual(["New visit request", line, "", "Name: Ali Hassan"]);
  expect(emailMessage(lead({ verified: false }), "https://x.test").subject).toBe("Visit request: A-0703 (a)");
  expect(emailMessage(lead(), "https://x.test").text).not.toContain("Unverified");
  const { verified: _v, ...old } = lead();
  expect(emailMessage(old as LeadDoc, "https://x.test").text).not.toContain("Unverified");
});

it("emailMessage copy", () => {
  const m = emailMessage(lead(), "https://x.test");
  expect(m.subject).toBe("Visit request: A-0703 (a)");
  expect(m.text.endsWith("All leads: https://x.test/admin/leads")).toBe(true);
  expect(m.text).toContain("Source: Direct");
  expect(m.text).toContain("Visit: On-site");
});
