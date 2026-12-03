import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Ltr } from "@/components/ui/Ltr";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { unitHref } from "@/lib/unitHref";
import type { L10n, UnitRow } from "@/data/types";

const cols = ["building", "unit", "floor", "layout", "beds", "baths", "area", "status", "view"] as const;

export async function ResidencesTable({ rows }: { rows: UnitRow[] }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale() as Promise<keyof L10n>]);
  return (
    <table className="hidden w-full border-collapse text-small lg:table">
      <caption className="sr-only">{t("residences_title")}</caption>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c} scope="col" className="label border-b border-muted py-3 pe-4 text-start font-medium text-muted">
              {t(`col_${c}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((u) => (
          <tr key={u.code} data-unit-row data-status={u.status} className="border-b border-line hover:bg-surface">
            <td className="h-14 pe-4">{u.buildingName[locale]}</td>
            <td className="pe-4 text-body font-medium">
              <Ltr>{u.code}</Ltr>
            </td>
            <td className="pe-4 tabular-nums">
              <Ltr>{u.floor}</Ltr>
            </td>
            <td className="pe-4">{u.typeName[locale]}</td>
            <td className="pe-4 tabular-nums">{u.bedrooms}</td>
            <td className="pe-4 tabular-nums">{u.baths}</td>
            <td className="pe-4 tabular-nums">
              <Ltr>{u.areaSqm}</Ltr>
            </td>
            <td className="pe-4">
              <StatusLabel status={u.status} />
            </td>
            <td className="pe-4">
              <Link href={unitHref(u.building, u)} aria-label={t("view_residence", { unit: u.code })} className="inline-flex min-h-11 items-center text-accent underline underline-offset-4 hover:text-text">
                {t("col_view")}
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
