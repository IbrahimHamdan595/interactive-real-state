import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getBuilding, getProject, getUnitType, unitForResidence } from "@/data";
import { ResidenceView } from "@/components/residence/ResidenceView";

export default async function ResidencePage({ params, searchParams }: PageProps<"/[locale]/b/[building]/residence/[type]">) {
  const { locale, building: slug, type: typeSlug } = await params;
  setRequestLocale(locale);
  const [building, type] = await Promise.all([getBuilding(slug), getUnitType(slug, typeSlug)]);
  if (!building?.published || !type) notFound();

  // A unit from another residence (or none) leaves the card without floor, code and status.
  const { unit: code } = await searchParams;
  const [unit, project] = await Promise.all([
    typeof code === "string" ? unitForResidence(slug, typeSlug, code) : undefined,
    getProject(),
  ]);

  return (
    <main className="flex-1">
      <ResidenceView
        building={{ slug: building.slug, name: building.name }}
        type={type}
        unit={unit}
        project={{ whatsappNumber: project.whatsappNumber }}
      />
    </main>
  );
}
