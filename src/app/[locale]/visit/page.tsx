import { getTranslations, setRequestLocale } from "next-intl/server";
import { getProject } from "@/data";
import { EnquiryForm } from "@/components/enquiry/EnquiryForm";
import { whatsappHref } from "@/lib/whatsapp";

export default async function VisitPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [project, t] = await Promise.all([getProject(), getTranslations()]);
  return (
    <main className="flex flex-1 flex-col items-start gap-6 px-4 pt-20 pb-12 lg:px-12">
      <h1 className="display text-display-lg">{t("enquiry_title")}</h1>
      <div className="w-full max-w-110">
        <EnquiryForm whatsappHref={whatsappHref(project.whatsappNumber, t("whatsapp_message_visit"))} />
      </div>
    </main>
  );
}
