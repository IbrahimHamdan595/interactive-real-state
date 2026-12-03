import { useLocale, useTranslations } from "next-intl";
import type { Building, L10n, Project, Unit, UnitType } from "@/data/types";
import { ActionPair } from "@/components/ui/ActionPair";
import { Ltr } from "@/components/ui/Ltr";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { RoomList, roomLinks } from "./RoomDots";

type Props = {
  building: Pick<Building, "slug" | "name">;
  type: UnitType;
  unit?: Unit;
  project: Pick<Project, "whatsappNumber">;
};

// Brief order. On phones the ActionPair moves up under the layout name, so the sheet's peek holds both.
export function ResidenceCard({ building, type, unit, project }: Props) {
  const t = useTranslations();
  const locale = useLocale() as keyof L10n;
  const buildingName = building.name[locale];
  const layout = type.name[locale];
  const summary = [buildingName, unit && t("floor_label", { n: unit.floor }), unit?.code, layout].filter(Boolean).join(" · ");
  const whatsappText = unit
    ? t("whatsapp_message_unit", { building: buildingName, floor: unit.floor, unit: unit.code, layout })
    : t("whatsapp_message_type", { building: buildingName, layout });
  const stats = [
    { label: t("stat_beds"), value: type.bedrooms },
    { label: t("stat_baths"), value: type.baths },
    // Only the number is isolated: the unit follows in the page's direction, so Arabic reads "118 م²".
    { label: t("stat_area"), value: t.rich("unit_sqm", { area: type.areaSqm, ltr: (c) => <Ltr>{c}</Ltr> }) },
  ];

  return (
    <article className="flex flex-col gap-6 px-4 pb-6 lg:p-6">
      <header className="flex flex-col gap-1 max-lg:order-first">
        {unit && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="label text-muted">{t.rich("floor_unit", { floor: unit.floor, unit: unit.code, ltr: (c) => <Ltr>{c}</Ltr> })}</span>
            <StatusLabel status={unit.status} />
          </p>
        )}
        {/* Lining figures: Cormorant's old-style "1" reads as "ı" in codes like A1. */}
        <h1 className="display text-display-md lining-nums lg:text-display-lg">{layout}</h1>
      </header>

      <dl className="grid grid-cols-3 divide-x divide-line border-y border-line">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse gap-1 px-4 py-3 first:ps-0">
            <dt className="label text-muted">{s.label}</dt>
            <dd className="text-lead">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2">
        <p>{t("card_price_on_request")}</p>
        <p className="line-clamp-2 text-small text-muted">{type.description[locale]}</p>
      </div>

      <div>
        <h2 className="label mb-2 text-muted">{t("rooms_heading")}</h2>
        <RoomList rooms={roomLinks(building.slug, type, locale, unit?.code)} />
      </div>

      <div data-sheet-peek className="max-lg:order-first">
        <ActionPair
          whatsappNumber={project.whatsappNumber}
          whatsappText={whatsappText}
          whatsappLabel={t("whatsapp_ask_price")}
          enquiry={{ unitCode: unit?.code, summary }}
        />
      </div>
    </article>
  );
}
