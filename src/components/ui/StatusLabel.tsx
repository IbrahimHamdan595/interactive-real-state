import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { Status } from "@/data/types";

export const statusDot: Record<Status, string> = {
  available: "bg-status-available",
  reserved: "bg-status-reserved",
  sold: "bg-status-sold",
};

// Never colour alone: the dot always sits beside words (the status word, or `children` such as "14 units available").
export function StatusLabel({ status, children }: { status: Status; children?: ReactNode }) {
  const t = useTranslations();
  return (
    <span className="inline-flex items-center gap-2 text-small text-text">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${statusDot[status]}`} />
      {children ?? t(`status_${status}`)}
    </span>
  );
}
