import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import "../globals.css";

// Unknown locales fall through to the server-rendered app/not-found.tsx instead of an empty error shell.
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider>
          <header>
            <nav className="flex gap-6 px-4 py-3">
              <a href={`/${locale}/residences`}>{t("nav_residences")}</a>
              <a href={`/${locale}/amenities`}>{t("nav_amenities")}</a>
              <a href={`/${locale}/location`}>{t("nav_location")}</a>
              <a href={`/${locale}/visit`} className="ms-auto">{t("nav_book_visit")}</a>
            </nav>
          </header>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
