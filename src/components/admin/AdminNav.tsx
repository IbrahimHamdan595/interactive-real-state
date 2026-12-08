"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-x-6 border-b border-line px-4 lg:px-12">
      {items.map((i) => {
        const current = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={current ? "page" : undefined} className={`inline-flex min-h-11 items-center border-b-2 text-small ${current ? "border-text text-text" : "border-transparent text-muted hover:text-text"}`}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
