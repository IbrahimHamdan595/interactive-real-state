"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonClass } from "@/components/ui/button";

const links = [
  { href: "/residences", key: "nav_residences" },
  { href: "/amenities", key: "nav_amenities" },
  { href: "/location", key: "nav_location" },
] as const;

export function MenuSheet() {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useTranslations();
  const close = () => ref.current?.close();
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="flex size-11 items-center justify-center rounded-xs border border-muted text-text"
        aria-label={t("nav_menu")}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 6h14M3 10h14M3 14h14" />
        </svg>
      </button>
      <dialog
        ref={ref}
        aria-label={t("nav_menu")}
        className="m-0 h-full max-h-none w-full max-w-none flex-col gap-0 bg-ink p-4 text-text open:flex backdrop:bg-ink"
      >
        <button
          type="button"
          onClick={close}
          className="flex size-11 items-center justify-center self-end rounded-xs border border-muted"
          aria-label={t("nav_close")}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
        <nav className="mt-8 flex flex-col">
          {links.map(({ href, key }) => (
            <Link
              key={href}
              href={href}
              onClick={close}
              className="label flex h-14 items-center border-b border-line text-body"
            >
              {t(key)}
            </Link>
          ))}
        </nav>
        <Link href="/visit" onClick={close} className={buttonClass("primary", "mt-8")}>
          {t("nav_book_visit")}
        </Link>
      </dialog>
    </div>
  );
}
