import { getCloudflareContext } from "@opennextjs/cloudflare";
import { after } from "next/server";
import { getProject, getUnit } from "@/data";
import { cleanUtm, deviceClass, validateEnquiry } from "@/lib/enquiry";
import { readBody, sameOrigin } from "@/server/http";
import { hashIp, RATE_LIMIT, recordLead, UNVERIFIED_LIMIT } from "@/server/leads";
import { alertConfig, deliverNewLead } from "@/server/notify";
import { verifyTurnstile } from "@/server/turnstile";

const empty = (status: number) => Response.json({}, { status });
const bad = (errors: string[] = []) => Response.json({ errors }, { status: 400 });
const str = (v: unknown) => (typeof v === "string" ? v : "");

// Public enquiry intake. Order matters: nothing touches Turnstile or the database until the cheap guards pass.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return empty(403);

  let text: string | null;
  try {
    text = await readBody(request, 10_240);
  } catch {
    return bad();
  }
  if (text === null) return empty(413);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return bad();
    body = parsed as Record<string, unknown>;
  } catch {
    return bad();
  }

  const now = new Date();
  const checked = validateEnquiry(
    { name: str(body.name), countryCode: str(body.countryCode), phone: str(body.phone), date: str(body.date), visitType: str(body.visitType), unit: str(body.unit) || undefined },
    now,
  );
  if (!checked.ok) return bad(checked.errors);
  const v = checked.value;
  // Hidden trap field: real visitors never fill it, so a bot gets a refusal and nothing is stored.
  if (str(body.message) !== "") return empty(403);

  const env = getCloudflareContext().env as unknown as Record<string, unknown>;
  const secret = str(env.TURNSTILE_SECRET);
  const salt = str(env.IP_HASH_SALT);
  if (!secret || !salt) {
    console.error("leads: config missing");
    return empty(503);
  }

  const ip = request.headers.get("cf-connecting-ip");
  const hostname = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  // Turnstile fails for some networks, so no token means unverified with a tighter limit; a token that is sent must still pass.
  const token = str(body.token);
  if (token && !(await verifyTurnstile(token, { secret, ip, hostname }))) return empty(403);

  const ipHash = await hashIp(ip ?? "local", salt);
  // The hourly count-then-insert is not atomic and tokenless requests have no per-request cost, so burst-limit them here.
  const limiter = (env as { LEADS_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> } }).LEADS_LIMITER;
  if (!token && limiter) {
    let allowed = true;
    try {
      allowed = (await limiter.limit({ key: ipHash })).success;
    } catch {
      console.error("leads: limiter failed"); // the hourly count in recordLead still applies
    }
    if (!allowed) return empty(429);
  }

  let result: Awaited<ReturnType<typeof recordLead>>;
  let unitCode: string | undefined;
  try {
    const unit = v.unit ? await getUnit(v.unit) : undefined;
    unitCode = unit?.code;
    result = await recordLead(
      {
        project: (await getProject()).slug,
        building: unit?.building ?? null,
        unit: unit?.code ?? null,
        name: v.name,
        phone: v.e164,
        preferredDate: v.date,
        visitType: v.visitType,
        locale: body.locale === "ar" ? "ar" : "en",
        device: deviceClass(request.headers.get("user-agent") ?? ""),
        utm: cleanUtm(body.utm),
        ipHash,
        verified: token !== "",
      },
      now,
      alertConfig(env).whatsapp !== null,
      token ? RATE_LIMIT : UNVERIFIED_LIMIT,
    );
  } catch (e) {
    // Never log the raw error: driver messages carry the cluster hostname.
    console.error("leads: store failed", e instanceof Error ? e.name : "unknown");
    return empty(503);
  }
  if (result === "limited") return empty(429);

  after(() => deliverNewLead(result.id));
  return Response.json({ unit: unitCode, date: v.date });
}
