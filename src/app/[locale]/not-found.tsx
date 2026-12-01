import { useTranslations } from "next-intl";

export default function LocaleNotFound() {
  const t = useTranslations();
  return (
    <main className="flex flex-1 items-center justify-center">
      <h1>{t("not_found_heading")}</h1>
    </main>
  );
}
