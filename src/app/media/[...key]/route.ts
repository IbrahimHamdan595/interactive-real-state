import { getCloudflareContext } from "@opennextjs/cloudflare";
import { serveMedia, type MediaEnv } from "@/server/media";

// Public and read-only: serveMedia 404s anything but this prefix's hash keys at a served width.
export async function GET(request: Request, ctx: RouteContext<"/media/[...key]">) {
  const { key } = await ctx.params;
  const url = new URL(request.url);
  return serveMedia(key.join("/"), Number(url.searchParams.get("w")), request.headers.get("accept"), getCloudflareContext().env as unknown as MediaEnv);
}
