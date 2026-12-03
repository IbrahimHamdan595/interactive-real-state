import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/ui/BackLink";

// A header link whose page is not built yet: its title, "Coming soon" and the way back. No stage, no invented content.
export async function ComingSoonPage({ title }: { title: "nav_amenities" | "nav_location" }) {
  const t = await getTranslations();
  return (
    <main className="flex flex-1 flex-col items-start gap-2 px-4 pt-18 pb-12 lg:px-12 lg:pt-24">
      <BackLink href="/" label={t("back_to_compound")} />
      <h1 className="display text-display-lg">{t(title)}</h1>
      <p className="label text-muted">{t("coming_soon")}</p>
    </main>
  );
}
