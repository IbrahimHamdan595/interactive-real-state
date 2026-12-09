import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTPayload, type JWTVerifyGetKey } from "jose";

const ISS = "https://team.cloudflareaccess.com";
const AUD = "aud-tag";

const env = vi.hoisted(() => ({}) as Record<string, unknown>);
const limiter = vi.hoisted(() => ({ calls: [] as { key: string }[], success: true }));
const req = vi.hoisted(() => ({ headers: {} as Record<string, string>, reads: 0 }));
const db = vi.hoisted(() => ({
  users: [] as { email: string; role: string }[],
  queries: [] as unknown[],
  calls: 0,
  fail: false,
}));
const jwks = vi.hoisted(() => ({ current: undefined as unknown, urls: [] as string[] }));

vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env }) }));
vi.mock("next/headers", () => ({ headers: async () => (req.reads++, new Headers(req.headers)) }));
vi.mock("@/server/db", () => ({
  withDb: async (fn: (d: unknown) => Promise<unknown>) => {
    db.calls++;
    if (db.fail) throw new Error("getaddrinfo ENOTFOUND cluster0.ab12c.mongodb.net");
    return fn({
      collection: () => ({
        findOne: async (q: { email: string }) => {
          db.queries.push(q);
          return db.users.find((u) => u.email === q.email) ?? null;
        },
      }),
    });
  },
}));
// The remote JWKS resolves to a local one so requireStaff's JWT path runs without network.
vi.mock("jose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("jose")>()),
  createRemoteJWKSet: (url: URL) => {
    jwks.urls.push(url.href);
    return jwks.current;
  },
}));

import { AccessDenied, AdminUnavailable, devBypassEmail, requireStaff, verifyAccessJwt } from "@/server/auth";

let key: CryptoKey;
let otherKey: CryptoKey;
let keys: JWTVerifyGetKey;
const cfg = { teamDomain: ISS, aud: AUD };

const sign = (
  claims: JWTPayload = { email: "a@b.co" },
  { iss = ISS, aud = AUD, exp = "5m" as string | number, k = key } = {},
) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(k);

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  key = pair.privateKey;
  otherKey = (await generateKeyPair("RS256")).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: "RS256" }] });
  jwks.current = keys;
});

beforeEach(() => {
  env.ACCESS_TEAM_DOMAIN = ISS;
  env.ACCESS_AUD = AUD;
  env.ACCESS_DEV_EMAIL = undefined;
  req.headers = { host: "compound-site.morning-firefly-503d.workers.dev" };
  req.reads = 0;
  db.users = [{ email: "owner@x.co", role: "owner" }, { email: "sales@x.co", role: "sales" }];
  db.queries = [];
  db.calls = 0;
  db.fail = false;
  jwks.urls = [];
  limiter.calls = [];
  limiter.success = true;
  env.AUTH_LIMITER = {
    limit: async (o: { key: string }) => (limiter.calls.push(o), { success: limiter.success }),
  };
});

afterEach(() => vi.restoreAllMocks());

// verifyAccessJwt

it("returns the email of a valid token", async () => {
  await expect(verifyAccessJwt(await sign(), cfg, keys)).resolves.toEqual({ email: "a@b.co" });
});

it("rejects a token for another audience", async () => {
  await expect(verifyAccessJwt(await sign(undefined, { aud: "other" }), cfg, keys)).rejects.toThrow();
});

it("rejects a token from another issuer", async () => {
  await expect(verifyAccessJwt(await sign(undefined, { iss: "https://evil.cloudflareaccess.com" }), cfg, keys)).rejects.toThrow();
});

it("rejects an expired token", async () => {
  const exp = Math.floor(Date.now() / 1000) - 60;
  await expect(verifyAccessJwt(await sign(undefined, { exp }), cfg, keys)).rejects.toThrow();
});

it("rejects a token signed by another key", async () => {
  await expect(verifyAccessJwt(await sign(undefined, { k: otherKey }), cfg, keys)).rejects.toThrow();
});

it("rejects an HS256 token even when the key resolver would accept it", async () => {
  const secret = new Uint8Array(32).fill(7);
  const token = await new SignJWT({ email: "a@b.co" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISS)
    .setAudience(AUD)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(secret);
  await expect(verifyAccessJwt(token, cfg, async () => secret)).rejects.toThrow();
});

it("rejects a null token", async () => {
  await expect(verifyAccessJwt(null, cfg, keys)).rejects.toThrow();
});

it("rejects a token with no email claim", async () => {
  await expect(verifyAccessJwt(await sign({}), cfg, keys)).rejects.toThrow();
});

it.each([123, "", ["a@b.co"]])("rejects an email claim of %j", async (email) => {
  await expect(verifyAccessJwt(await sign({ email }), cfg, keys)).rejects.toThrow();
});

it("rejects a token with no exp claim", async () => {
  const noExp = await new SignJWT({ email: "a@b.co" })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(ISS)
    .setAudience(AUD)
    .setIssuedAt()
    .sign(key);
  await expect(verifyAccessJwt(noExp, cfg, keys)).rejects.toThrow();
});

// devBypassEmail

it("allows the dev bypass on localhost and 127.0.0.1, any port", () => {
  expect(devBypassEmail("localhost:8787", "a@b.co")).toBe("a@b.co");
  expect(devBypassEmail("127.0.0.1:3000", "a@b.co")).toBe("a@b.co");
});

it("refuses the dev bypass on any other host", () => {
  expect(devBypassEmail("compound-site.morning-firefly-503d.workers.dev", "a@b.co")).toBeNull();
  expect(devBypassEmail("localhost.evil.com", "a@b.co")).toBeNull();
});

it("refuses the dev bypass when no dev email is set", () => {
  expect(devBypassEmail("localhost:8787", "")).toBeNull();
  expect(devBypassEmail("localhost:8787", undefined)).toBeNull();
});

// requireStaff

const withToken = async (claims?: JWTPayload) => {
  req.headers["cf-access-jwt-assertion"] = await sign(claims);
};

it("returns the staff member for a valid token and an allowed role", async () => {
  await withToken({ email: "owner@x.co" });
  await expect(requireStaff(["owner"])).resolves.toEqual({ email: "owner@x.co", role: "owner" });
});

it("lower-cases the token email before the users lookup", async () => {
  await withToken({ email: "Owner@X.co" });
  await expect(requireStaff(["owner"])).resolves.toEqual({ email: "owner@x.co", role: "owner" });
  expect(db.queries).toEqual([{ email: "owner@x.co" }]);
});

it("fetches the team JWKS per call, from the team domain", async () => {
  await withToken({ email: "owner@x.co" });
  await requireStaff(["owner"]);
  await requireStaff(["owner"]);
  expect(jwks.urls).toEqual([`${ISS}/cdn-cgi/access/certs`, `${ISS}/cdn-cgi/access/certs`]);
});

it("denies a role that is not allowed", async () => {
  await withToken({ email: "sales@x.co" });
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
});

it("denies a stored role that is not a valid Role", async () => {
  db.users.push({ email: "admin@x.co", role: "admin" });
  await withToken({ email: "admin@x.co" });
  await expect(requireStaff(["owner", "sales", "editor"])).rejects.toBeInstanceOf(AccessDenied);
});

it("denies an email that is not in users", async () => {
  await withToken({ email: "stranger@x.co" });
  await expect(requireStaff(["owner", "sales", "editor"])).rejects.toBeInstanceOf(AccessDenied);
});

it("denies a request with no token", async () => {
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
});

it("denies an invalid token as AccessDenied", async () => {
  req.headers["cf-access-jwt-assertion"] = "not.a.jwt";
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
});

it("a bad token never reaches the database", async () => {
  req.headers["cf-access-jwt-assertion"] = "not.a.jwt";
  db.fail = true;
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
  expect(db.calls).toBe(0);
});

it.each(["ACCESS_TEAM_DOMAIN", "ACCESS_AUD"])("fails closed when %s is empty", async (name) => {
  await withToken({ email: "owner@x.co" });
  env[name] = "";
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
  // Headers are read before failing closed, so Next never prerenders a guarded page as a static 404.
  expect(req.reads).toBe(1);
  req.headers = { host: "localhost:8787" };
  env.ACCESS_DEV_EMAIL = "owner@x.co";
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
});

it("uses the dev email on localhost without a token", async () => {
  req.headers = { host: "localhost:8787" };
  env.ACCESS_DEV_EMAIL = "Owner@x.co";
  await expect(requireStaff(["owner"])).resolves.toEqual({ email: "owner@x.co", role: "owner" });
});

it("ignores the dev email on an edge request that forges a local host", async () => {
  // OpenNext copies X-Forwarded-Host into host, so a deployed request can arrive as "localhost".
  req.headers = { host: "localhost", "x-forwarded-host": "localhost", "cf-ray": "8f1c2d3e4f5a6b7c-FRA" };
  env.ACCESS_DEV_EMAIL = "owner@x.co";
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
});

it("ignores the dev email on a public host", async () => {
  env.ACCESS_DEV_EMAIL = "owner@x.co";
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
});

it("never logs the token or the email", async () => {
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));
  await withToken({ email: "stranger@x.co" });
  await requireStaff(["owner"]).catch(() => {});
  await withToken({ email: "owner@x.co" });
  await requireStaff(["owner"]);
  for (const s of spies) expect(s).not.toHaveBeenCalled();
});

it("a users lookup failure after a valid token is AdminUnavailable, logged by name only", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const warn = vi.spyOn(console, "warn");
  await withToken({ email: "owner@x.co" });
  db.fail = true;
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AdminUnavailable);
  expect(spy.mock.calls).toEqual([["auth: staff lookup failed", "Error"]]);
  expect(JSON.stringify(spy.mock.calls)).not.toContain("mongodb.net");
  expect(warn).not.toHaveBeenCalled();
});

// AUTH_LIMITER

it("a limited IP is denied before any key fetch", async () => {
  await withToken({ email: "owner@x.co" });
  req.headers["cf-connecting-ip"] = "203.0.113.9";
  limiter.success = false;
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
  expect(limiter.calls).toEqual([{ key: "203.0.113.9" }]);
  expect(jwks.urls).toEqual([]);
  expect(db.calls).toBe(0);
});

it("no token never touches the limiter", async () => {
  await expect(requireStaff(["owner"])).rejects.toBeInstanceOf(AccessDenied);
  expect(limiter.calls).toEqual([]);
});

it("the dev bypass never touches the limiter", async () => {
  req.headers = { host: "localhost:8787", "cf-access-jwt-assertion": "x.y.z" };
  env.ACCESS_DEV_EMAIL = "owner@x.co";
  await expect(requireStaff(["owner"])).resolves.toEqual({ email: "owner@x.co", role: "owner" });
  expect(limiter.calls).toEqual([]);
});

it("an allowed IP proceeds as before, keyed unknown without an IP header", async () => {
  await withToken({ email: "owner@x.co" });
  await expect(requireStaff(["owner"])).resolves.toEqual({ email: "owner@x.co", role: "owner" });
  expect(limiter.calls).toEqual([{ key: "unknown" }]);
});

it("a missing binding is skipped", async () => {
  delete env.AUTH_LIMITER;
  await withToken({ email: "owner@x.co" });
  await expect(requireStaff(["owner"])).resolves.toEqual({ email: "owner@x.co", role: "owner" });
});
