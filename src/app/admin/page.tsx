import Link from "next/link";
import { UnitsTable } from "@/components/admin/UnitsTable";
import { getCatalog } from "@/data";
import { listBuildingsIn, listUnitsIn } from "@/data/catalog";
import { parseAdminFilters } from "@/lib/admin";
import { adminStaff } from "./guard";

const chip = "inline-flex min-h-11 items-center rounded-xs border px-4 text-small";
const chipState = (on: boolean) => (on ? "border-text bg-surface text-text" : "border-muted text-muted hover:border-text hover:text-text");

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await adminStaff(); // before any read: the layout's check alone doesn't stop this page rendering
  const [sp, catalog] = await Promise.all([searchParams, getCatalog()]);
  const buildings = listBuildingsIn(catalog);
  const { building, floor } = parseAdminFilters(sp, buildings);
  const rows = listUnitsIn(catalog, { building, floorMin: floor, floorMax: floor }, true);
  const filters = [{ slug: undefined, name: "All buildings" }, ...buildings.map((b) => ({ slug: b.slug, name: b.published ? b.name.en : `${b.name.en} (unpublished)` }))];
  const floors = [...(buildings.find((b) => b.slug === building)?.floors ?? [])].sort((x, y) => y.number - x.number);

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>Units · Admin</title>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-lead font-medium">Units</h1>
          <p className="text-small text-muted">{rows.length} units</p>
        </div>
        <nav aria-label="Filter by building" className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Link key={f.name} href={f.slug ? `/admin?building=${f.slug}` : "/admin"} aria-current={f.slug === building ? "page" : undefined} className={`${chip} ${chipState(f.slug === building)}`}>
              {f.name}
            </Link>
          ))}
        </nav>
      </div>
      {building && floors.length > 0 && (
        <nav aria-label="Filter by floor" className="flex flex-wrap gap-2">
          {[{ number: undefined, name: "All floors" }, ...floors.map((f) => ({ number: f.number, name: `Floor ${f.number}` }))].map((f) => (
            <Link
              key={f.name}
              href={f.number === undefined ? `/admin?building=${building}` : `/admin?building=${building}&floor=${f.number}`}
              aria-current={f.number === floor ? "page" : undefined}
              className={`${chip} ${chipState(f.number === floor)}`}
            >
              {f.name}
            </Link>
          ))}
        </nav>
      )}
      <UnitsTable rows={rows} />
    </main>
  );
}
