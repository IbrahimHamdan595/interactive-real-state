import { getCloudflareContext } from "@opennextjs/cloudflare";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { fontVariables } from "@/app/fonts";
import { AppHeader } from "@/components/shell/AppHeader";
import { UtmCapture } from "@/components/shell/UtmCapture";
import { StageProvider } from "@/components/stage/Stage";
import { getProject } from "@/data";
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
  await connection(); // the catalog is read per request (then cached), never at build time
  // error.tsx can't catch this layout, so a catalog failure renders the shell without the name and the page's error reaches it.
  const project = await getProject().catch((e) => {
    console.error("layout: catalog load failed", e instanceof Error ? e.name : "unknown");
    return null;
  });
  const { TURNSTILE_SITE_KEY } = getCloudflareContext().env as unknown as { TURNSTILE_SITE_KEY?: string };

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`h-full antialiased ${fontVariables}`}>
      <body className="relative min-h-full flex flex-col">
        {TURNSTILE_SITE_KEY && <meta name="turnstile-site-key" content={TURNSTILE_SITE_KEY} />}
        <UtmCapture />
        <NextIntlClientProvider>
          <AppHeader projectName={project?.name} />
          <StageProvider>{children}</StageProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
