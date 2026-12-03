import { setRequestLocale } from "next-intl/server";
import { ComingSoonPage } from "@/components/shell/ComingSoonPage";

export default async function LocationPage({ params }: PageProps<"/[locale]/location">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ComingSoonPage title="nav_location" />;
}
