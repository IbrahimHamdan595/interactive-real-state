import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { listBuildings, listUnits } from "@/data";
import { parseFilters } from "@/lib/filters";
import { FilterBar } from "@/components/residences/FilterBar";
import { ResidencesTable } from "@/components/residences/ResidencesTable";
import { UnitCard } from "@/components/residences/UnitCard";
import type { L10n } from "@/data/types";

export default async function ResidencesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [sp, t, buildings, all] = await Promise.all([searchParams, getTranslations(), listBuildings(), listUnits({})]);
  const published = buildings.filter((b) => b.published);
  const values = parseFilters(sp, buildings.map((b) => b.slug)); // any real slug; an unpublished one lists nothing
  const rows = await listUnits(values);
  const l = (await getLocale()) as keyof L10n;
  const unique = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);

  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-20 pb-12 lg:px-12">
      <h1 className="display text-display-lg">{t("residences_title")}</h1>
      <FilterBar
        buildings={published.map((b) => ({ slug: b.slug, name: b.name[l] }))}
        values={values}
        bedroomOptions={unique(all.map((u) => u.bedrooms))}
        floorOptions={unique(all.map((u) => u.floor))}
        count={rows.length}
      />
      {rows.length === 0 ? (
        <p className="py-12 text-lead text-muted">{t("residences_empty")}</p>
      ) : (
        <>
          <ResidencesTable rows={rows} />
          <ul className="flex flex-col gap-3 lg:hidden">
            {rows.map((u) => (
              <UnitCard key={u.code} u={u} />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
