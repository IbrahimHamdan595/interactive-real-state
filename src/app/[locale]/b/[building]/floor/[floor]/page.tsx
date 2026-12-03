import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getBuilding, listFloorSummaries } from "@/data";
import { TowerView } from "@/components/tower/TowerView";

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
