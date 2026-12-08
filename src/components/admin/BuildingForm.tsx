"use client";

import { useActionState } from "react";
import { saveBuilding } from "@/app/admin/content-actions";
import { buttonClass } from "@/components/ui/button";
import type { L10n } from "@/data/types";

const input = "min-h-11 w-full rounded-xs border border-muted bg-ink px-3 text-body text-text";

export function BuildingForm({ slug, name, sortOrder, published }: { slug: string; name: L10n; sortOrder: number; published: boolean }) {
  const [state, action, pending] = useActionState(saveBuilding.bind(null, slug), null);
  return (
    <form action={action} className="flex flex-col gap-4 rounded-xs border border-line bg-surface p-4">
      <h2 className="text-body font-medium">Details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-small text-muted">
          Name (English)
          <input name="name_en" defaultValue={name.en} required maxLength={80} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Name (Arabic)
          <input name="name_ar" defaultValue={name.ar} required maxLength={80} lang="ar" dir="rtl" className={`${input} font-arabic`} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Sort order (0 to 999)
          <input name="sortOrder" type="number" inputMode="numeric" min={0} max={999} defaultValue={sortOrder} required className={`${input} sm:max-w-40`} />
        </label>
        <label className="flex min-h-11 items-center gap-3 self-end text-body text-text">
          <input name="published" type="checkbox" defaultChecked={published} className="size-5 accent-accent" />
          Published
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClass("primary", "disabled:opacity-50")}>
          Save building
        </button>
        <p role="status" className="text-small text-muted">
          {pending ? "Saving…" : state && <span className="text-text">{state.message}</span>}
        </p>
      </div>
    </form>
  );
}
