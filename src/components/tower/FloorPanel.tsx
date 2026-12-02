"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Ltr } from "@/components/ui/Ltr";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { CUTAWAY_SIZES, takeOverClick, useZoomNavigate } from "@/components/stage/useZoomNavigate";
import { pathBBox } from "@/lib/geometry";
import type { FloorSummary, L10n } from "@/data/types";

export const unitHref = (building: string, u: { type: string; code: string }) => `/b/${building}/residence/${u.type}?unit=${u.code}`;

// Desktop: the selected floor's units. Phones show the same rows in the PickerSheet.
export function FloorPanel({ building, summary }: { building: string; summary: FloorSummary }) {
  const t = useTranslations();
  const locale = useLocale() as keyof L10n;
  const { intent, go } = useZoomNavigate();
  const floorBox = pathBBox(summary.floor.d);
  return (
    <section
      aria-label={t("floor_label", { n: summary.floor.number })}
      className="pointer-events-auto fixed bottom-12 inset-s-12 z-10 hidden w-105 flex-col border border-line bg-surface p-4 lg:flex"
    >
      <h2 className="display mb-2 text-display-md">{t("floor_label", { n: summary.floor.number })}</h2>
      <ul>
        {summary.units.map((u) => {
          const href = unitHref(building, u);
          const preview = () => intent(href, u.cutaway, CUTAWAY_SIZES);
          return (
            <li key={u.code}>
              {/* A real link (keyboard, no JavaScript); a plain click zooms toward this floor, then cross-fades to the cutaway. */}
              <Link
                href={href}
                onClick={(e) => takeOverClick(e, () => go(href, floorBox, u.cutaway, CUTAWAY_SIZES))}
                onPointerEnter={preview}
                onPointerDown={preview}
                className="flex min-h-14 items-center gap-4 border-t border-line hover:text-accent"
              >
                <span className="w-16 shrink-0 text-lead font-medium">
                  <Ltr>{u.code}</Ltr>
                </span>
                <span className="min-w-0 truncate text-small text-muted">{u.typeName[locale]}</span>
                <span className="ms-auto shrink-0">
                  <StatusLabel status={u.status} />
                </span>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden className="shrink-0 text-muted rtl:-scale-x-100">
                  <path d="M6 3l5 5-5 5" />
                </svg>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
