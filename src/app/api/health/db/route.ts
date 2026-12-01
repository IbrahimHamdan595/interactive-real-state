import { withDb } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  try {
    await withDb((db) => db.command({ ping: 1 }));
    return Response.json({ ok: true, ms: Date.now() - start });
  } catch (err) {
    // Details stay in the Worker log; the response never carries hosts or user names.
    console.error("db health failed", err);
    return Response.json({ ok: false }, { status: 503 });
  }
}
