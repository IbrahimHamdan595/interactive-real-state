import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getBuilding, getProject, listBuildings, listFloorSummaries } from "@/data";
import { routing } from "@/i18n/routing";
import { TowerView } from "@/components/tower/TowerView";
import { ActionPair } from "@/components/ui/ActionPair";
import { BackLink } from "@/components/ui/BackLink";

export async function generateStaticParams() {
  const buildings = await listBuildings();
  return routing.locales.flatMap((locale) => buildings.map((b) => ({ locale, building: b.slug })));
}

export default async function TowerPage({ params }: PageProps<"/[locale]/b/[building]">) {
  const { locale, building: slug } = await params;
  setRequestLocale(locale);
  const building = await getBuilding(slug);
  if (!building) notFound();

  if (!building.published || !building.tower) {
    const [project, t] = await Promise.all([getProject(), getTranslations()]);
    const name = building.name[locale as "en" | "ar"];
    return (
      <main className="flex flex-1 flex-col items-start justify-center gap-6 px-4 pt-14 pb-12 lg:px-12">
        <BackLink href="/" label={t("back_to_compound")} />
        <div className="flex max-w-110 flex-col gap-2">
          <h1 className="display text-display-lg">{name}</h1>
          <p className="label text-muted">{t("coming_soon")}</p>
        </div>
        <div className="w-full max-w-110">
          <ActionPair whatsappNumber={project.whatsappNumber} whatsappText={t("whatsapp_message_building", { building: name })} enquiry={{ summary: name }} />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1">
      <TowerView building={building} floors={await listFloorSummaries(slug)} />
    </main>
  );
}
