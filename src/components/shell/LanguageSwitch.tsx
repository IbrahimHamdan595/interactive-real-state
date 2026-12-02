"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const options = [
  { locale: "en", text: "EN" },
  { locale: "ar", text: "العربية" },
] as const;

export function LanguageSwitch() {
  const current = useLocale();
  const pathname = usePathname();
  const t = useTranslations();
  return (
    <nav aria-label={t("lang_label")} className="flex items-center text-small">
      {options.map(({ locale, text }, i) => (
        <span key={locale} className="flex items-center">
          {i > 0 && <span aria-hidden className="text-muted">|</span>}
          <Link
            href={pathname}
            locale={locale}
            lang={locale}
            aria-current={current === locale ? "true" : undefined}
            className={`flex min-h-11 min-w-11 items-center justify-center px-2 ${current === locale ? "text-text" : "text-muted hover:text-text"}`}
          >
            {text}
          </Link>
        </span>
      ))}
    </nav>
  );
}
