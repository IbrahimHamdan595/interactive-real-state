const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
// Cloudflare's published test secrets always answer hostname "example.com" and no action.
const TEST_SECRET = /^[123]x0{31}AA$/;

type Opts = { secret: string; ip: string | null; hostname: string };

export async function verifyTurnstile(token: string, opts: Opts, fetchFn: typeof fetch = fetch): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: opts.secret, response: token });
  if (opts.ip) body.set("remoteip", opts.ip);
  try {
    const res = await fetchFn(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean; hostname?: string; action?: string };
    if (data.success !== true) return false;
    if (TEST_SECRET.test(opts.secret)) return true;
    return data.hostname === opts.hostname && data.action === "lead";
  } catch {
    return false;
  }
}
