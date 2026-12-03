import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getBuilding, getProject, getUnitType, unitForResidence } from "@/data";
import type { L10n } from "@/data/types";
import { adjacentRooms } from "@/lib/rooms";
import { Stage, StageOverlay } from "@/components/stage/Stage";
import { BackLink } from "@/components/ui/BackLink";
import { Ltr } from "@/components/ui/Ltr";
import { RoomBar } from "@/components/room/RoomBar";

export default async function RoomPage({
  params,
  searchParams,
}: PageProps<"/[locale]/b/[building]/residence/[type]/[room]">) {
  const {
    locale,
    building: slug,
    type: typeSlug,
    room: roomSlug,
  } = await params;
  setRequestLocale(locale);
  const l = locale as keyof L10n;
  const [building, type] = await Promise.all([
    getBuilding(slug),
    getUnitType(slug, typeSlug),
  ]);
  if (!building?.published || !type) notFound();
  const room = type.rooms.find((r) => r.slug === roomSlug);
  if (!room) notFound();

  const { unit: code } = await searchParams;
  const [unit, project, t] = await Promise.all([
    typeof code === "string"
      ? unitForResidence(slug, typeSlug, code)
      : undefined,
    getProject(),
    getTranslations(),
  ]);

  const query = unit ? `?unit=${unit.code}` : "";
  const residenceBase = `/b/${slug}/residence/${typeSlug}`;
  const { prev, next, index, total } = adjacentRooms(type.rooms, roomSlug);
  const link = (r: typeof room) => ({
    href: `${residenceBase}/${r.slug}${query}`,
    image: r.image,
  });
  const layout = type.name[l];
  const summary = [
    building.name[l],
    unit && t("floor_label", { n: unit.floor }),
    unit?.code,
    layout,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="flex-1">
      <Stage
        render={room.image}
        alt={`${room.name[l]}, ${layout}`}
        preload
        transitionClass="room-fade"
      />
      <StageOverlay>
        <div className="pointer-events-auto absolute start-4 top-14 lg:start-12 lg:top-18">
          <BackLink
            href={`${residenceBase}${query}`}
            label={t.rich("back_to_residence", {
              unit: unit?.code ?? "none",
              ltr: (c) => <Ltr>{c}</Ltr>,
            })}
          />
        </div>
        <RoomBar
          name={room.name[l]}
          index={index}
          total={total}
          prev={link(prev)}
          next={link(next)}
          whatsappNumber={project.whatsappNumber}
          whatsappText={
            unit
              ? t("whatsapp_message_unit", {
                  building: building.name[l],
                  floor: unit.floor,
                  unit: unit.code,
                  layout,
                })
              : t("whatsapp_message_type", {
                  building: building.name[l],
                  layout,
                })
          }
          summary={summary}
          unitCode={unit?.code}
        />
      </StageOverlay>
    </main>
  );
}
