import { getCloudflareContext } from "@opennextjs/cloudflare";
import { retryAlerts } from "@/server/notify";

const sha256 = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");

// Called by worker.ts's scheduled handler every minute. A wrong or missing bearer looks like a missing route.
export async function POST(request: Request) {
  const { CRON_SECRET } = getCloudflareContext().env as { CRON_SECRET?: string };
  if (!CRON_SECRET) return Response.json({}, { status: 503 });

  // Equal-length digests, so the comparison never depends on where the strings differ.
  const [got, want] = await Promise.all([sha256(request.headers.get("authorization") ?? ""), sha256(`Bearer ${CRON_SECRET}`)]);
  if (got !== want) return Response.json({}, { status: 404 });

  try {
    return Response.json(await retryAlerts(new Date()));
  } catch (e) {
    console.error("alerts: retry failed", e instanceof Error ? e.name : "unknown");
    return Response.json({}, { status: 503 });
  }
}
