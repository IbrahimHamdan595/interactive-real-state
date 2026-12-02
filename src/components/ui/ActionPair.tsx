import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonClass } from "@/components/ui/button";
import { whatsappHref } from "@/lib/whatsapp";

type Props = {
  whatsappText: string;
  whatsappNumber: string;
  // Feeds the EnquiryPanel in Task 8; until then Book a Visit links to /visit.
  enquiry: { unitCode?: string; summary: string };
};

export function ActionPair({ whatsappText, whatsappNumber }: Props) {
  const t = useTranslations();
  return (
    <div className="grid grid-cols-2 gap-2">
      <Link href="/visit" className={buttonClass("primary")}>
        {t("nav_book_visit")}
      </Link>
      {/* WhatsApp leads on phones, where most buyers start the conversation. */}
      <a
        href={whatsappHref(whatsappNumber, whatsappText)}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass("outline", "max-lg:order-first")}
      >
        {t("whatsapp_us")}
      </a>
    </div>
  );
}
