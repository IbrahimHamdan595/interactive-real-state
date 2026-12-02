import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getBuilding, listBuildings, listFloorSummaries } from "@/data";
import { routing } from "@/i18n/routing";
import { TowerView } from "@/components/tower/TowerView";

export const dynamicParams = false;

export async function generateStaticParams() {
  const buildings = (await listBuildings()).filter((b) => b.published);
  const perBuilding = await Promise.all(buildings.map(async (b) => ({ b, floors: await listFloorSummaries(b.slug) })));
  return routing.locales.flatMap((locale) =>
    perBuilding.flatMap(({ b, floors }) => floors.map((f) => ({ locale, building: b.slug, floor: String(f.floor.number) }))),
  );
}

export default async function FloorPage({ params }: PageProps<"/[locale]/b/[building]/floor/[floor]">) {
  const { locale, building: slug, floor } = await params;
  setRequestLocale(locale);
  const building = await getBuilding(slug);
  const n = Number(floor);
  if (!building?.published || !building.tower) notFound();
  const floors = await listFloorSummaries(slug);
  if (!floors.some((f) => f.floor.number === n)) notFound();

  return (
    <main className="flex-1">
      <TowerView building={building} floors={floors} selected={n} />
    </main>
  );
}
