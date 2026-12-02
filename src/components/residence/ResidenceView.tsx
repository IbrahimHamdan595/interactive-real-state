"use client";

import { ViewTransition } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { Building, L10n, Project, Unit, UnitType } from "@/data/types";
import { BackLink } from "@/components/ui/BackLink";
import { CUTAWAY_SIZES } from "@/components/stage/useZoomNavigate";
import { DraggableSheet } from "./DraggableSheet";
import { PinchPanStage } from "./PinchPanStage";
import { ResidenceCard } from "./ResidenceCard";
import { RoomDots, RoomHighlight, roomLinks } from "./RoomDots";

// Desktop: cutaway in the start 60%, card in the end 40%. Phones: pinch-and-pan cutaway, card in a bottom sheet.
export function ResidenceView({
  building,
  type,
  unit,
  project,
}: {
  building: Pick<Building, "slug" | "name">;
  type: UnitType;
  unit?: Unit;
  project: Pick<Project, "whatsappNumber">;
}) {
  const t = useTranslations();
  const locale = useLocale() as keyof L10n;
  const layout = type.name[locale];
  const { cutaway } = type;

  return (
    <RoomHighlight>
      {/* The interface layer, paired with the tower's StageOverlay; the cutaway inside is captured on its own as "stage". */}
      <ViewTransition name="stage-ui" share="stage-crossfade" default="none">
        <div className="flex flex-col pt-14 lg:grid lg:h-dvh lg:grid-cols-[3fr_2fr] lg:gap-12 lg:px-12 lg:pt-18 lg:pb-12">
          <div className="flex min-h-0 flex-col">
            <div className="px-4 lg:px-0">
              <BackLink href={`/b/${building.slug}`} label={t("back_to_building", { building: building.name[locale] })} />
            </div>
            {/* Pairs with the tower's Stage, so Tower → Residence cross-fades (the transform stays on PinchPanStage's inner box). */}
            <ViewTransition name="stage" share="stage-crossfade" default="none">
              <PinchPanStage width={cutaway.width} height={cutaway.height} className="h-[55dvh] lg:h-auto lg:flex-1">
                <Image
                  src={cutaway.src}
                  alt={t("residence_alt", { layout })}
                  fill
                  sizes={CUTAWAY_SIZES}
                  preload
                  draggable={false}
                  className="object-contain"
                />
                <RoomDots rooms={roomLinks(building.slug, type, locale, unit?.code)} />
              </PinchPanStage>
            </ViewTransition>
          </div>
          <DraggableSheet label={t("residence_details")} className="lg:self-center lg:max-h-full lg:rounded-xs lg:border">
            <ResidenceCard building={building} type={type} unit={unit} project={project} />
          </DraggableSheet>
        </div>
      </ViewTransition>
    </RoomHighlight>
  );
}
