import { useLocale } from "next-intl";
import type { L10n } from "@/data/types";

// Initials always come from the English name ("SC"); the label shows the name in the page's language.
export function LogoPlaceholder({ name }: { name: L10n }) {
  const locale = useLocale() as keyof L10n;
  const initials = name.en
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="display flex size-7 shrink-0 items-center justify-center border border-text text-[14px]" aria-hidden>
        {initials}
      </span>
      <span className="label truncate">{name[locale]}</span>
    </span>
  );
}
