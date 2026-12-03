import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Ltr } from "@/components/ui/Ltr";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { unitHref } from "@/lib/unitHref";
import type { L10n, UnitRow } from "@/data/types";

export async function UnitCard({ u }: { u: UnitRow }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale() as Promise<keyof L10n>]);
  return (
    <li data-unit-card data-status={u.status}>
      <Link
        href={unitHref(u.building, u)}
        aria-label={t("view_residence", { unit: u.code })}
        className="flex flex-col gap-2 rounded-xs border border-line bg-surface p-4 hover:border-muted"
      >
        <span className="flex items-baseline justify-between gap-4">
          <span className="display text-display-md">
            <Ltr>{u.code}</Ltr>
          </span>
          <StatusLabel status={u.status} />
        </span>
        <span className="text-small text-muted">
          {u.buildingName[locale]} · {t("floor_label", { n: u.floor })} · {u.typeName[locale]}
        </span>
        <span className="text-small">
          {t("stat_beds")} {u.bedrooms} · {t("stat_baths")} {u.baths} · {t.rich("unit_sqm", { area: u.areaSqm, ltr: (c) => <Ltr>{c}</Ltr> })}
        </span>
        <span className="label text-muted">{t("card_price_on_request")}</span>
      </Link>
    </li>
  );
}
