import Link from "next/link";
import { UnitsTable } from "@/components/admin/UnitsTable";
import { listBuildings, listUnits } from "@/data";
import { parseFilters } from "@/lib/filters";
import { adminStaff } from "./guard";

const chip = "inline-flex min-h-11 items-center rounded-xs border px-4 text-small";

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await adminStaff(); // before any read: the layout's check alone doesn't stop this page rendering
  const [sp, buildings] = await Promise.all([searchParams, listBuildings()]);
  const published = buildings.filter((b) => b.published);
  const { building } = parseFilters(sp, published.map((b) => b.slug));
  const rows = await listUnits({ building });
  const filters = [{ slug: undefined, name: "All buildings" }, ...published.map((b) => ({ slug: b.slug, name: b.name.en }))];

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-lead font-medium">Units</h1>
          <p className="text-small text-muted">{rows.length} units</p>
        </div>
        <nav aria-label="Filter by building" className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Link
              key={f.name}
              href={f.slug ? `/admin?building=${f.slug}` : "/admin"}
              aria-current={f.slug === building ? "page" : undefined}
              className={`${chip} ${f.slug === building ? "border-text bg-surface text-text" : "border-muted text-muted hover:border-text hover:text-text"}`}
            >
              {f.name}
            </Link>
          ))}
        </nav>
      </div>
      <UnitsTable rows={rows} />
    </main>
  );
}
