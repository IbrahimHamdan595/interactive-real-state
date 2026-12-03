"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const options = [
  { locale: "en", text: "EN" },
  { locale: "ar", text: "العربية" },
] as const;

// The query (?unit=, the /residences filters) carries over to the other language. A static page has no query
// while it prerenders, so it ships the query-less links and the boundary fills them in on the client.
export function LanguageSwitch() {
  return (
    <Suspense fallback={<Links />}>
      <WithQuery />
    </Suspense>
  );
}

function WithQuery() {
  return <Links query={useSearchParams().toString()} />;
}

function Links({ query }: { query?: string }) {
  const current = useLocale();
  const pathname = usePathname();
  const t = useTranslations();
  return (
    <nav aria-label={t("lang_label")} className="flex items-center text-small">
      {options.map(({ locale, text }, i) => (
        <span key={locale} className="flex items-center">
          {i > 0 && <span aria-hidden className="text-muted">|</span>}
          <Link
            href={{ pathname, query }}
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
