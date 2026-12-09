import { setRequestLocale } from "next-intl/server";
import { availableCount, getProject, listBuildings } from "@/data";
import { forVisitor } from "@/data/catalog";
import { CompoundView } from "@/components/compound/CompoundView";

export default async function CompoundPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [project, buildings] = await Promise.all([getProject(), listBuildings()]);
  const available = Object.fromEntries(await Promise.all(buildings.map(async (b) => [b.slug, await availableCount(b.slug)])));

  return (
    <main className="flex-1">
      <CompoundView project={project} buildings={buildings.map(forVisitor)} available={available} />
    </main>
  );
}
