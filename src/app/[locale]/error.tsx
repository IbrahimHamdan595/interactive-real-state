"use client";

import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/button";
import { WHATSAPP_NUMBER, whatsappHref } from "@/lib/whatsapp";

// The catalog is unreachable and this page isn't cached yet: a quiet way out, never the error itself.
export default function LocaleError() {
  const t = useTranslations();
  return (
    <main className="flex flex-1 flex-col items-start gap-6 px-4 pt-20 pb-12 lg:px-12 lg:pt-24">
      <div className="flex max-w-110 flex-col gap-2">
        <h1 className="display text-display-lg">{t("error_heading")}</h1>
        <p className="text-muted">{t("error_body")}</p>
      </div>
      <a href={whatsappHref(WHATSAPP_NUMBER, t("whatsapp_message_hello"))} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}>
        {t("whatsapp_us")}
      </a>
    </main>
  );
}
