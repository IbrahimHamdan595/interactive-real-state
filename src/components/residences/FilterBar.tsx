"use client";

import { useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Status, UnitFilter } from "@/data/types";

type Props = {
  buildings: { slug: string; name: string }[];
  values: UnitFilter;
  bedroomOptions: number[];
  floorOptions: number[];
  count: number;
};

const field = "min-h-11 w-full rounded-xs border border-muted bg-ink px-3 text-small text-text";

function Form({ buildings, values, bedroomOptions, floorOptions, auto, onDone }: Omit<Props, "count"> & { auto: boolean; onDone?: () => void }) {
  const t = useTranslations();
  const id = useId();
  const ref = useRef<HTMLFormElement>(null);
  const select = (name: string, label: string, value: string | number | undefined, options: { value: string | number; label: string }[]) => (
    <label className="flex flex-col gap-1">
      <span className="label text-muted">{label}</span>
      <select name={name} defaultValue={value ?? ""} className={field} id={`${id}${name}`}>
        <option value="">{t("filter_all")}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  const floors = floorOptions.map((n) => ({ value: n, label: String(n) }));
  return (
    // GET form: works without JavaScript through Apply; with it, a change submits at once on desktop.
    <form ref={ref} method="get" onChange={auto ? () => ref.current?.requestSubmit() : undefined} className="grid grid-cols-2 gap-3 lg:flex lg:items-end">
      <div className="col-span-2 lg:col-span-1 lg:w-48">
        {select("building", t("filter_building"), values.building, buildings.map((b) => ({ value: b.slug, label: b.name })))}
      </div>
      {select("bedrooms", t("filter_bedrooms"), values.bedrooms, bedroomOptions.map((n) => ({ value: n, label: String(n) })))}
      {select(
        "status",
        t("filter_status"),
        values.status,
        (["available", "reserved", "sold"] as Status[]).map((s) => ({ value: s, label: t(`status_${s}`) })),
      )}
      {select("floorMin", t("filter_floor_from"), values.floorMin, floors)}
      {select("floorMax", t("filter_floor_to"), values.floorMax, floors)}
      <button type="submit" onClick={onDone} className={buttonClass("primary", "col-span-2 lg:col-span-1")}>
        {t("filters_apply")}
      </button>
    </form>
  );
}

export function FilterBar(props: Props) {
  const t = useTranslations();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  const active = Object.keys(props.values).length > 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <p role="status" className="text-small text-muted">
          {t("residences_count", { count: props.count })}
          <span className="max-lg:hidden"> · {t("card_price_on_request")}</span>
        </p>
        <div className="flex items-center gap-3">
          {active && (
            <Link href="/residences" className="inline-flex min-h-11 items-center text-small text-muted underline underline-offset-4 hover:text-text">
              {t("filters_clear")}
            </Link>
          )}
          <button type="button" onClick={() => ref.current?.showModal()} aria-haspopup="dialog" className={buttonClass("outline", "lg:hidden")}>
            {t("filters_button")}
          </button>
        </div>
      </div>
      <div className="hidden lg:block">
        <Form {...props} auto />
      </div>
      <dialog
        ref={ref}
        aria-label={t("filters_button")}
        onClick={(e) => e.target === ref.current && close()}
        className="m-0 mt-auto max-h-[85dvh] w-full max-w-none flex-col gap-4 rounded-xs border-t border-muted bg-surface p-4 text-text open:flex backdrop:bg-ink/80 lg:hidden"
      >
        <button type="button" onClick={close} aria-label={t("filters_close")} className="flex size-11 items-center justify-center self-end rounded-xs border border-muted">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
        <Form {...props} auto={false} onDone={close} />
      </dialog>
    </div>
  );
}
