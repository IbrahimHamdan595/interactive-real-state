import Link from "next/link";
import { Ltr } from "@/components/ui/Ltr";
import { buttonClass } from "@/components/ui/button";
import { getCatalog } from "@/data";
import { listBuildingsIn } from "@/data/catalog";
import { alertLabel, parseLeadFilter } from "@/lib/leads";
import { listLeads } from "@/server/leads";
import { requireRole } from "../guard";

const beirut = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", dateStyle: "medium", timeStyle: "short" });
const field = "min-h-11 w-full rounded-xs border border-muted bg-ink px-3 text-body text-text";
// Phones keep Received, Name, Phone and Email; the rest is on the CSV.
const cols = [
  { name: "Received", cls: "" },
  { name: "Name", cls: "" },
  { name: "Phone", cls: "" },
  { name: "Unit", cls: "max-sm:hidden" },
  { name: "Preferred date", cls: "max-sm:hidden" },
  { name: "Visit", cls: "max-sm:hidden" },
  { name: "Source", cls: "max-sm:hidden" },
  { name: "Email", cls: "" },
  { name: "WhatsApp", cls: "max-sm:hidden" },
];

export default async function LeadsPage({ searchParams }: PageProps<"/admin/leads">) {
  await requireRole(["owner", "sales"]); // before any read
  const [sp, catalog] = await Promise.all([searchParams, getCatalog()]);
  const filter = parseLeadFilter(sp);
  const [rows, buildings] = [await listLeads(filter, 100), listBuildingsIn(catalog)];
  const names = new Map(buildings.map((b) => [b.slug, b.name.en]));
  const query = new URLSearchParams(
    Object.entries({ from: filter.from, to: filter.to, building: filter.building, unit: filter.unit, visit: filter.visitType }).filter((e): e is [string, string] => !!e[1]),
  ).toString();

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>Leads · Admin</title>
      <h1 className="text-lead font-medium">Leads</h1>
      <form method="get" className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="flex flex-col gap-1 text-small text-muted">
          From
          <input type="date" name="from" defaultValue={filter.from} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          To
          <input type="date" name="to" defaultValue={filter.to} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Building
          <select name="building" defaultValue={filter.building ?? ""} className={field}>
            <option value="">All buildings</option>
            {buildings.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name.en}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Unit
          <input type="text" name="unit" dir="ltr" defaultValue={filter.unit} autoComplete="off" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Visit type
          <select name="visit" defaultValue={filter.visitType ?? ""} className={field}>
            <option value="">All</option>
            <option value="onsite">On-site</option>
            <option value="video">Video call</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
          <button type="submit" className={buttonClass("primary")}>
            Filter
          </button>
          <Link href="/admin/leads" className={buttonClass("outline")}>
            Clear
          </Link>
          <Link href={`/admin/leads/csv${query ? `?${query}` : ""}`} prefetch={false} className={buttonClass("outline")}>
            Export CSV
          </Link>
        </div>
      </form>
      {rows.length === 0 ? (
        <p className="text-body text-muted">No leads match these filters.</p>
      ) : (
        <table className="w-full border-collapse text-small">
          <caption className="sr-only">Leads, newest first</caption>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.name} scope="col" className={`label border-b border-muted py-3 pe-4 text-start font-medium text-muted ${c.cls}`}>
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.createdAt.toISOString() + r.phone} className="border-b border-line align-top">
                <td className="py-2 pe-4">
                  <Ltr>{beirut.format(r.createdAt)}</Ltr>
                </td>
                <td className="py-2 pe-4">
                  {r.name}
                  {r.verified === false && <span className="label ms-2 text-muted">Unverified</span>}
                  {r.alertFailed && <p className="mt-1 border-s-2 border-status-reserved ps-2 text-text">Alert failed</p>}
                </td>
                <td className="py-2 pe-4">
                  <Ltr>{r.phone}</Ltr>
                </td>
                <td className="py-2 pe-4 max-sm:hidden">
                  {r.unit ? <Ltr>{r.unit}</Ltr> : "None"}
                  {r.building && <span className="block text-muted">{names.get(r.building) ?? r.building}</span>}
                </td>
                <td className="py-2 pe-4 max-sm:hidden">
                  <Ltr>{r.preferredDate}</Ltr>
                </td>
                <td className="py-2 pe-4 max-sm:hidden">{r.visitType === "video" ? "Video call" : "On-site"}</td>
                <td className="py-2 pe-4 max-sm:hidden">{r.utm.source ?? "Direct"}</td>
                <td className="py-2 pe-4" title={r.alerts.email?.lastError ?? undefined}>
                  {alertLabel(r.alerts.email)}
                </td>
                <td className="py-2 max-sm:hidden" title={r.alerts.whatsapp?.lastError ?? undefined}>
                  {alertLabel(r.alerts.whatsapp)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-small text-muted">Showing the newest 100. Export CSV for all.</p>
    </main>
  );
}
