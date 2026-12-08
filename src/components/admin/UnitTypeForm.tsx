"use client";

import { useActionState } from "react";
import { saveUnitType } from "@/app/admin/content-actions";
import { buttonClass } from "@/components/ui/button";
import type { L10n } from "@/data/types";

const input = "min-h-11 w-full rounded-xs border border-muted bg-ink px-3 text-body text-text";
const area = "w-full rounded-xs border border-muted bg-ink px-3 py-2 text-body text-text";
const label = "flex flex-col gap-1 text-small text-muted";

type Details = { name: L10n; description: L10n; bedrooms: number; baths: number; areaSqm: number };

export function UnitTypeForm({ building, type, details: d }: { building: string; type: string; details: Details }) {
  const [state, action, pending] = useActionState(saveUnitType.bind(null, building, type), null);
  const number = (name: string, text: string, value: number, min: number, max: number) => (
    <label className={label}>
      {text}
      <input name={name} type="number" inputMode="numeric" min={min} max={max} defaultValue={value} required className={`${input} sm:max-w-40`} />
    </label>
  );
  return (
    <form action={action} className="flex flex-col gap-4 rounded-xs border border-line bg-surface p-4">
      <h2 className="text-body font-medium">Details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Name (English)
          <input name="name_en" defaultValue={d.name.en} required maxLength={80} className={input} />
        </label>
        <label className={label}>
          Name (Arabic)
          <input name="name_ar" defaultValue={d.name.ar} required maxLength={80} lang="ar" dir="rtl" className={`${input} font-arabic`} />
        </label>
        <label className={label}>
          Description (English)
          <textarea name="description_en" rows={4} defaultValue={d.description.en} required maxLength={600} className={area} />
        </label>
        <label className={label}>
          Description (Arabic)
          <textarea name="description_ar" rows={4} defaultValue={d.description.ar} required maxLength={600} lang="ar" dir="rtl" className={`${area} font-arabic`} />
        </label>
      </div>
      <div className="flex flex-wrap gap-4">
        {number("bedrooms", "Bedrooms (0 to 10)", d.bedrooms, 0, 10)}
        {number("baths", "Baths (0 to 10)", d.baths, 0, 10)}
        {number("areaSqm", "Area in m² (10 to 2,000)", d.areaSqm, 10, 2000)}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClass("primary", "disabled:opacity-50")}>
          Save unit type
        </button>
        <p role="status" className="text-small text-muted">
          {pending ? "Saving…" : state && <span className="text-text">{state.message}</span>}
        </p>
      </div>
    </form>
  );
}
