"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/button";
import { EnquiryPanel } from "@/components/enquiry/EnquiryPanel";
import { whatsappHref } from "@/lib/whatsapp";

type Props = {
  whatsappText: string;
  whatsappNumber: string;
  enquiry: { unitCode?: string; summary: string };
};

export function ActionPair({ whatsappText, whatsappNumber, enquiry }: Props) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const href = whatsappHref(whatsappNumber, whatsappText);
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={buttonClass("primary")}>
        {t("nav_book_visit")}
      </button>
      {/* WhatsApp leads on phones, where most buyers start the conversation. */}
      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "max-lg:order-first")}>
        {t("whatsapp_us")}
      </a>
      <EnquiryPanel open={open} onClose={() => setOpen(false)} unitCode={enquiry.unitCode} summary={enquiry.summary} whatsappHref={href} />
    </div>
  );
}
