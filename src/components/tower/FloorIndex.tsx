import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Ltr } from "@/components/ui/Ltr";
import type { FloorSummary } from "@/data/types";

// Desktop keyboard path to every floor: a vertical list of numbers along the end edge.
export function FloorIndex({ building, floors, selected }: { building: string; floors: FloorSummary[]; selected?: number }) {
  const t = useTranslations();
  return (
    <nav aria-label={t("tower_floors")} className="pointer-events-auto fixed inset-e-12 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center lg:flex">
      <span className="label mb-2 text-muted">{t("tower_floors")}</span>
      {floors.map(({ floor }) => {
        const on = floor.number === selected;
        return (
          <Link
            key={floor.number}
            href={`/b/${building}/floor/${floor.number}`}
            aria-current={on ? "page" : undefined}
            aria-label={t("floor_label", { n: floor.number })}
            className={`flex h-11 min-w-11 items-center justify-center rounded-xs text-small ${on ? "border border-accent text-accent" : "text-text hover:text-accent"}`}
          >
            <Ltr>{floor.number}</Ltr>
          </Link>
        );
      })}
    </nav>
  );
}
