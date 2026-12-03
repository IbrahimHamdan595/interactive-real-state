import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Cormorant_Garamond, Inter, IBM_Plex_Sans_Arabic } from "next/font/google";
import { AppHeader } from "@/components/shell/AppHeader";
import { StageProvider } from "@/components/stage/Stage";
import { getProject } from "@/data";
import { routing } from "@/i18n/routing";
import "../globals.css";

const display = Cormorant_Garamond({ weight: "500", subsets: ["latin"], display: "swap", variable: "--font-cormorant" });
const ui = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const arabic = IBM_Plex_Sans_Arabic({ weight: ["400", "500", "600"], subsets: ["arabic"], display: "swap", variable: "--font-plex-arabic" });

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
  const project = await getProject().catch(() => null);

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={`h-full antialiased ${display.variable} ${ui.variable} ${arabic.variable}`}>
      <body className="relative min-h-full flex flex-col">
        <NextIntlClientProvider>
          <AppHeader projectName={project?.name} />
          <StageProvider>{children}</StageProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
