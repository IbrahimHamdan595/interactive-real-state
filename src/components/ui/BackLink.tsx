import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export function BackLink({ href, label }: { href: string; label: ReactNode }) {
  return (
    <Link href={href} className="label inline-flex min-h-11 items-center gap-2 text-text hover:text-accent">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden className="shrink-0 rtl:-scale-x-100">
        <path d="M10 3L5 8l5 5" />
      </svg>
      {label}
    </Link>
  );
}
