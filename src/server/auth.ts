import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { withDb } from "./db.ts";

export type Role = "owner" | "sales" | "editor";
export type Staff = { email: string; role: Role };

export class AccessDenied extends Error {
  name = "AccessDenied";
}

// The users lookup itself failed (Atlas unreachable): not an identity failure, so it must not look like a 404.
export class AdminUnavailable extends Error {
  name = "AdminUnavailable";
}

export async function verifyAccessJwt(
  token: string | null,
  cfg: { teamDomain: string; aud: string },
  // Built per call, never at module level: jose caches the in-flight JWKS fetch, and Workers forbid awaiting another request's I/O.
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(`${cfg.teamDomain}/cdn-cgi/access/certs`)),
): Promise<{ email: string }> {
  if (!token) throw new AccessDenied();
  const { payload } = await jwtVerify(token, keys, {
    issuer: cfg.teamDomain,
    audience: cfg.aud,
    algorithms: ["RS256"],
    requiredClaims: ["exp"],
  });
  if (typeof payload.email !== "string" || !payload.email) throw new AccessDenied();
  return { email: payload.email };
}

// cf-ray is set by Cloudflare's edge on every request and a client can't remove it. OpenNext copies a client's X-Forwarded-Host into host, so host alone can be forged on the deployed Worker.
export function devBypassEmail(host: string, devEmail: string | undefined, viaEdge = false): string | null {
  if (viaEdge) return null;
  const hostname = host.replace(/:\d+$/, "");
  return devEmail && (hostname === "localhost" || hostname === "127.0.0.1") ? devEmail : null;
}

// Identity failures (config, token, unknown email, role) are AccessDenied. A failing users lookup is AdminUnavailable.
// Only the error name is logged for it: never the token, email or message.
export async function requireStaff(allowed: Role[]): Promise<Staff> {
  let email: string;
  try {
    // First, so a page guarded only by requireStaff is always dynamic, never prerendered as a static 404.
    const h = await headers();
    const env = getCloudflareContext().env as Partial<Record<"ACCESS_TEAM_DOMAIN" | "ACCESS_AUD" | "ACCESS_DEV_EMAIL", string>> & {
      AUTH_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
    };
    const { ACCESS_TEAM_DOMAIN: teamDomain, ACCESS_AUD: aud } = env;
    if (!teamDomain || !aud) throw new AccessDenied();
    const bypass = devBypassEmail(h.get("host") ?? "", env.ACCESS_DEV_EMAIL, h.has("cf-ray"));
    const token = h.get("cf-access-jwt-assertion");
    // A flood of forged tokens from one IP must not cause a JWKS fetch each; no binding in local dev.
    if (!bypass && token && env.AUTH_LIMITER && !(await env.AUTH_LIMITER.limit({ key: h.get("cf-connecting-ip") ?? "unknown" })).success) {
      throw new AccessDenied();
    }
    email = (bypass ?? (await verifyAccessJwt(token, { teamDomain, aud })).email).toLowerCase();
  } catch (e) {
    unstable_rethrow(e);
    throw new AccessDenied();
  }
  let user: Staff | null;
  try {
    user = await withDb((db) => db.collection<Staff>("users").findOne({ email }));
  } catch (e) {
    unstable_rethrow(e);
    console.error("auth: staff lookup failed", e instanceof Error ? e.name : "unknown");
    throw new AdminUnavailable();
  }
  if (!user || !allowed.includes(user.role)) throw new AccessDenied();
  return { email: user.email, role: user.role };
}
