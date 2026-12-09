import { AccessDenied, requireStaff } from "@/server/auth";
import { leadsCsv, parseLeadFilter } from "@/lib/leads";
import { listLeads } from "@/server/leads";

export async function GET(request: Request) {
  try {
    await requireStaff(["owner", "sales"]);
  } catch (err) {
    return new Response(null, { status: err instanceof AccessDenied ? 404 : 503 });
  }
  try {
    const filter = parseLeadFilter(Object.fromEntries(new URL(request.url).searchParams));
    // shortcut: 10,000-row cap, page the export if a site passes it
    const body = leadsCsv(await listLeads(filter, 10_000));
    return new Response(body, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    console.error("leads csv: export failed", e instanceof Error ? e.name : "unknown");
    return new Response(null, { status: 503 });
  }
}
