import { AccessDenied, AdminUnavailable, requireStaff } from "@/server/auth";
import { connectClient, withDb } from "@/server/db";

// Owner-only round trip to Atlas, split into connect, one ping and close (Task 6 reads these timings).
export async function GET() {
  try {
    await requireStaff(["owner"]);
  } catch (err) {
    if (err instanceof AccessDenied) return Response.json({ ok: false }, { status: 403 });
    if (err instanceof AdminUnavailable) return Response.json({ ok: false }, { status: 503 });
    throw err;
  }
  let connectMs = 0;
  let closeMs = 0;
  const start = Date.now();
  const opMs = await withDb(
    async (db) => {
      const t = Date.now();
      await db.command({ ping: 1 });
      return Date.now() - t;
    },
    async (uri) => {
      const t = Date.now();
      const client = await connectClient(uri);
      connectMs = Date.now() - t;
      return {
        db: (name) => client.db(name),
        close: async () => {
          const c = Date.now();
          await client.close();
          closeMs = Date.now() - c;
        },
      };
    },
  );
  return Response.json({ ok: true, ms: Date.now() - start, connectMs, opMs, closeMs });
}
