import { setRequestLocale } from "next-intl/server";
import { ComingSoonPage } from "@/components/shell/ComingSoonPage";

// Both locales prerender through the locale layout's generateStaticParams.
export default async function AmenitiesPage({ params }: PageProps<"/[locale]/amenities">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ComingSoonPage title="nav_amenities" />;
}
