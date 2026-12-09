"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Building, L10n, Project } from "@/data/types";
import type { BBox } from "@/lib/geometry";
import { Stage, StageOverlay } from "@/components/stage/Stage";
import { HotspotLayer, type Region } from "@/components/stage/HotspotLayer";
import { PickerSheet } from "@/components/stage/PickerSheet";
import { takeOverClick, useZoomNavigate } from "@/components/stage/useZoomNavigate";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { ComingSoonPanel } from "./ComingSoonPanel";

export function CompoundView({
  project,
  buildings,
  available,
}: {
  project: Project;
  buildings: Building[];
  available: Record<string, number>;
}) {
  const t = useTranslations();
  const locale = useLocale() as keyof L10n;
  const { intent, go } = useZoomNavigate();
  const [soon, setSoon] = useState<Building | null>(null);

  const bySlug = new Map(buildings.map((b) => [b.slug, b]));
  const select = (b: Building, region: BBox | null) => (b.published ? go(`/b/${b.slug}`, region, b.tower) : setSoon(b));
  const preview = (b: Building) => b.published && b.tower && intent(`/b/${b.slug}`, b.tower);
  const ariaLabel = (b: Building) =>
    b.published
      ? t("aria_building", { name: b.name[locale], count: available[b.slug] })
      : t("aria_building_coming_soon", { name: b.name[locale] });

  // A path whose building is gone from the catalog draws no hotspot.
  const regions: Region[] = project.buildingPaths.flatMap(({ building, d }) => {
    const b = bySlug.get(building);
    if (!b) return [];
    const count = available[b.slug];
    return {
      id: b.slug,
      d,
      ariaLabel: ariaLabel(b),
      comingSoon: !b.published,
      tooltip: (
        <>
          <p className="display text-display-md">{b.name[locale]}</p>
          {b.published ? (
            <>
              <p className="text-small text-muted">{t("building_floors", { count: b.floors.filter((f) => f.d !== "").length })}</p>
              <StatusLabel status={count > 0 ? "available" : "sold"}>{t("units_available", { count })}</StatusLabel>
            </>
          ) : (
            <p className="label text-muted">{t("coming_soon")}</p>
          )}
        </>
      ),
    };
  });

  return (
    <>
      <Stage render={project.aerial} alt={t("compound_aerial_alt", { name: project.name[locale] })} preload>
        <HotspotLayer
          render={project.aerial}
          regions={regions}
          onActivate={(id, box) => {
            const b = bySlug.get(id);
            if (b) select(b, box);
          }}
          onIntent={(id) => {
            const b = bySlug.get(id);
            if (b) preview(b);
          }}
        />
      </Stage>

      <StageOverlay>
        <div className="fixed inset-x-0 bottom-34 flex flex-col gap-2 px-4 lg:bottom-12 lg:px-12">
          <h1 className="display text-display-lg lg:text-display-xl">
            {project.name[locale]}
          </h1>
          <div className="flex flex-wrap items-center gap-x-12">
            <p className="text-small text-muted">
              {project.city[locale]} · {t("compound_building_count", { count: buildings.length })}
            </p>
            {/* Desktop keyboard path to every building; phones use the picker sheet. */}
            <nav aria-label={t("compound_buildings")} className="pointer-events-auto hidden items-center gap-2 lg:flex">
              <span className="label me-2 text-muted">{t("compound_buildings")}</span>
              {buildings.map((b) => {
                // shortcut: the slug doubles as the short label ("A"); add a short-name field if slugs stop being letters.
                const text = b.slug.toUpperCase();
                const cls = "label flex size-11 items-center justify-center hover:text-accent";
                return b.published ? (
                  <Link
                    key={b.slug}
                    href={`/b/${b.slug}`}
                    aria-label={ariaLabel(b)}
                    onClick={(e) => takeOverClick(e, () => select(b, null))}
                    onPointerEnter={() => preview(b)}
                    onPointerDown={() => preview(b)}
                    className={`${cls} text-text`}
                  >
                    {text}
                  </Link>
                ) : (
                  <button key={b.slug} type="button" onClick={() => setSoon(b)} aria-label={ariaLabel(b)} className={`${cls} text-muted`}>
                    {text}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <PickerSheet
          title={t("compound_choose_building")}
          rows={buildings.map((b) => ({
            id: b.slug,
            primary: b.name[locale],
            secondary: b.published ? t("units_available", { count: available[b.slug] }) : t("coming_soon"),
            onIntent: () => preview(b),
            onSelect: () => select(b, null),
            ...(b.published && { href: `/b/${b.slug}` }),
          }))}
        />
      </StageOverlay>

      <ComingSoonPanel
        name={soon ? soon.name[locale] : ""}
        whatsappNumber={project.whatsappNumber}
        open={soon !== null}
        onClose={() => setSoon(null)}
      />
    </>
  );
}
