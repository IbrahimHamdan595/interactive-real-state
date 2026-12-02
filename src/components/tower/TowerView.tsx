"use client";

import { Fragment } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Building, FloorSummary, L10n } from "@/data/types";
import { Stage } from "@/components/stage/Stage";
import { HotspotLayer, type Region } from "@/components/stage/HotspotLayer";
import { PickerSheet, type PickerRow } from "@/components/stage/PickerSheet";
import { BackLink } from "@/components/ui/BackLink";
import { Ltr } from "@/components/ui/Ltr";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { FloorIndex } from "./FloorIndex";
import { FloorPanel, unitHref } from "./FloorPanel";

const codes = (f: FloorSummary) =>
  f.units.map((u, i) => (
    <Fragment key={u.code}>
      {i > 0 && " · "}
      <Ltr>{u.code}</Ltr>
    </Fragment>
  ));

export function TowerView({ building, floors, selected }: { building: Building; floors: FloorSummary[]; selected?: number }) {
  const t = useTranslations();
  const locale = useLocale() as keyof L10n;
  const router = useRouter();
  const go = (n: number | string) => router.push(`/b/${building.slug}/floor/${n}`);
  const current = floors.find((f) => f.floor.number === selected);

  const regions: Region[] = floors.map((f) => ({
    id: String(f.floor.number),
    d: f.floor.d,
    ariaLabel: t("aria_floor", { n: f.floor.number, count: f.available }),
    tooltip: (
      <>
        <p className="display text-display-md">{f.floor.number}</p>
        <p className="text-small text-muted">{codes(f)}</p>
        <StatusLabel status={f.available > 0 ? "available" : "sold"}>{t("units_available", { count: f.available })}</StatusLabel>
      </>
    ),
  }));

  // On a floor route the sheet lists that floor's units, open; elsewhere it lists floors.
  const rows: PickerRow[] = current
    ? [
        ...current.units.map((u) => ({
          id: u.code,
          primary: <Ltr>{u.code}</Ltr>,
          secondary: (
            <span className="flex items-center gap-3">
              {u.typeName[locale]}
              <StatusLabel status={u.status} />
            </span>
          ),
          href: unitHref(building.slug, u),
        })),
        { id: "all", primary: t("tower_all_floors"), secondary: null, href: `/b/${building.slug}` },
      ]
    : floors.map((f) => ({
        id: String(f.floor.number),
        primary: f.floor.number,
        secondary: (
          <>
            {codes(f)} · {t("units_available", { count: f.available })}
          </>
        ),
        onSelect: () => go(f.floor.number),
      }));

  return (
    <>
      <Stage render={building.tower!} alt={t("tower_alt", { name: building.name[locale] })} preload>
        <HotspotLayer render={building.tower!} regions={regions} activeId={selected === undefined ? undefined : String(selected)} onActivate={go} />
      </Stage>

      <div className="pointer-events-none fixed inset-x-0 top-14 flex flex-col gap-2 px-4 lg:top-18 lg:px-12">
        <div className="pointer-events-auto self-start">
          <BackLink href="/" label={t("back_to_compound")} />
        </div>
        <h1 className="display text-display-md lg:text-display-lg">{building.name[locale]}</h1>
      </div>

      <FloorIndex building={building.slug} floors={floors} selected={selected} />
      {current && <FloorPanel building={building.slug} summary={current} />}
      <PickerSheet
        key={selected ?? "floors"}
        title={current ? t("floor_label", { n: current.floor.number }) : t("tower_floors")}
        rows={rows}
        defaultOpen={!!current}
      />
    </>
  );
}
