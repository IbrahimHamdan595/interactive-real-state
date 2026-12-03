import { useTranslations } from "next-intl";
import type { L10n } from "@/data/types";
import { Link } from "@/i18n/navigation";
import { buttonClass } from "@/components/ui/button";
import { LanguageSwitch } from "./LanguageSwitch";
import { LogoPlaceholder } from "./LogoPlaceholder";
import { MenuSheet } from "./MenuSheet";

const links = [
  { href: "/residences", key: "nav_residences" },
  { href: "/amenities", key: "nav_amenities" },
  { href: "/location", key: "nav_location" },
] as const;

export function AppHeader({ projectName }: { projectName?: L10n }) {
  const t = useTranslations();
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="absolute inset-x-0 top-0 z-20 flex h-14 items-center gap-4 px-4 lg:h-18 lg:px-12"
    >
      <Link href="/" className="me-auto flex min-h-11 min-w-0 items-center">
        {projectName ? <LogoPlaceholder name={projectName} /> : <span className="label">{t("back_to_compound")}</span>}
      </Link>
      <nav className="hidden items-center gap-8 lg:flex">
        {links.map(({ href, key }) => (
          <Link key={href} href={href} className="label flex min-h-11 items-center text-text hover:text-accent">
            {t(key)}
          </Link>
        ))}
      </nav>
      <LanguageSwitch />
      <Link href="/visit" className={buttonClass("outline-accent", "max-lg:hidden")}>
        {t("nav_book_visit")}
      </Link>
      <MenuSheet />
    </header>
  );
}
