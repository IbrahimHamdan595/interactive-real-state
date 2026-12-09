"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FocusEvent, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { sendEnquiry, type EnquiryResult } from "@/components/enquiry/send";
import { Turnstile } from "@/components/enquiry/Turnstile";
import { COUNTRY_CODES, dateWindow, splitCodes, validateEnquiry, type EnquiryField } from "@/lib/enquiry";
import { buttonClass } from "@/components/ui/button";
import { Ltr } from "@/components/ui/Ltr";

const control = "h-12 rounded-xs border border-muted bg-ink px-3 text-body text-text";
const FIELDS: EnquiryField[] = ["name", "phone", "date", "visitType"];

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="label text-muted">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-err`} className="border-s-2 border-status-reserved ps-2 text-small">
          {error}
        </p>
      )}
    </div>
  );
}

function read(form: HTMLFormElement) {
  const d = new FormData(form);
  const s = (k: string) => String(d.get(k) ?? "");
  return { name: s("name"), countryCode: s("countryCode"), phone: s("phone"), date: s("date"), visitType: s("visitType"), unit: s("unit") };
}

function Summary({ text, className }: { text: string; className?: string }) {
  return (
    <p className={className}>
      {splitCodes(text).map((p, i) => (p.ltr ? <Ltr key={i}>{p.text}</Ltr> : p.text))}
    </p>
  );
}

export function EnquiryForm({ unit, summary, whatsappHref }: { unit?: string; summary?: string; whatsappHref: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const uid = useId();
  const [state, formAction, pending] = useActionState<EnquiryResult, FormData>(sendEnquiry, { status: "idle" });
  const [errs, setErrs] = useState<EnquiryField[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [widgetFailed, setWidgetFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [seen, setSeen] = useState(state);
  // Server errors replace the inline ones when a new result arrives.
  if (state !== seen) {
    setSeen(state);
    if (state.status === "invalid") setErrs(state.errors);
    // Any other refusal may have spent the token, so the next try gets a fresh widget.
    else if (state.status !== "sent") {
      setAttempt((a) => a + 1);
      setToken(null);
      setWidgetFailed(false);
    }
  }
  const blocked = widgetFailed ? "unverified" : state.status === "unavailable" || state.status === "limited" || state.status === "unverified" ? state.status : null;
  // The window depends on the visitor's day, so it is set after mount, never baked into the static page.
  const formRef = useRef<HTMLFormElement>(null);
  // A server rejection moves focus to the first bad field, so screen readers hear its error.
  useEffect(() => {
    if (state.status !== "invalid") return;
    formRef.current?.querySelector<HTMLElement>(`[name="${state.errors[0]}"]`)?.focus();
  }, [state]);
  const dateRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const { min, max } = dateWindow(new Date());
    Object.assign(dateRef.current ?? {}, { min, max });
  }, [state.status]);

  const whatsapp = (
    <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass(blocked ? "primary" : "outline")}>
      {t("whatsapp_us")}
    </a>
  );

  if (state.status === "sent") {
    return (
      <div role="status" className="flex flex-col gap-6">
        <h2 className="display text-display-md">{t.rich("enquiry_success", { unit: state.unit ?? "none", ltr: (c) => <Ltr>{c}</Ltr> })}</h2>
        {summary && <Summary text={summary} className="text-muted" />}
        <p>
          <span className="label block text-muted">{t("field_date")}</span>
          <Ltr>{state.date}</Ltr>
        </p>
        {whatsapp}
      </div>
    );
  }

  const fieldOf = (target: EventTarget) => (target as unknown as HTMLInputElement).name as EnquiryField;
  const flagged = (form: HTMLFormElement, field: EnquiryField) => {
    const r = validateEnquiry(read(form), new Date());
    return !r.ok && r.errors.includes(field);
  };
  // Blur only adds errors and typing only clears them: removing one on blur would shift the layout between
  // mousedown and mouseup on the submit button and swallow the click.
  const onBlur = (e: FocusEvent<HTMLFormElement>) => {
    const field = fieldOf(e.target);
    if (FIELDS.includes(field) && flagged(e.currentTarget, field)) setErrs((p) => [...new Set([...p, field])]);
  };
  const onInput = (e: FormEvent<HTMLFormElement>) => {
    const field = fieldOf(e.target);
    if (errs.includes(field) && !flagged(e.currentTarget, field)) setErrs((p) => p.filter((x) => x !== field));
  };
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // Not the form's action prop: React would clear every field after a rejected submit.
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  };
  const bad = (f: EnquiryField) => errs.includes(f);
  const err = (f: EnquiryField, key: string) => (bad(f) ? t(key) : undefined);
  const a11y = (f: EnquiryField, id: string) => ({ "aria-invalid": bad(f) || undefined, "aria-describedby": bad(f) ? `${id}-err` : undefined });

  return (
    <div className="flex flex-col gap-6">
      {blocked && (
        <>
          <p role="alert" className="border-s-2 border-status-reserved ps-2">
            {t(`enquiry_${blocked}`)}
          </p>
          {whatsapp}
        </>
      )}
      <form ref={formRef} noValidate action={formAction} onSubmit={onSubmit} onBlur={onBlur} onInput={onInput} className="flex flex-col gap-6">
        <input type="hidden" name="locale" value={locale} />
        {unit && <input type="hidden" name="unit" value={unit} />}
        {summary && (
          <div className="flex flex-col gap-2">
            <span className="label text-muted">{t("enquiry_unit_summary")}</span>
            <Summary text={summary} />
          </div>
        )}

        <Field id={`${uid}-name`} label={t("field_name")} error={err("name", "err_name")}>
          <input id={`${uid}-name`} name="name" type="text" autoComplete="name" maxLength={100} className={`${control} w-full`} {...a11y("name", `${uid}-name`)} />
        </Field>

        <Field id={`${uid}-phone`} label={t("field_phone")} error={err("phone", "err_phone")}>
          <div className="flex gap-2" dir="ltr">
            <select name="countryCode" aria-label={t("field_country_code")} defaultValue="+961" className={`${control} w-28 shrink-0`}>
              {COUNTRY_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input id={`${uid}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} className={`${control} min-w-0 flex-1`} {...a11y("phone", `${uid}-phone`)} />
          </div>
        </Field>

        <Field id={`${uid}-date`} label={t("field_date")} error={err("date", "err_date")}>
          <input id={`${uid}-date`} name="date" type="date" dir="ltr" ref={dateRef} className={`${control} w-full text-start scheme-dark`} {...a11y("date", `${uid}-date`)} />
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-2 text-muted">{t("field_visit_type")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["onsite", "video"] as const).map((v) => (
              <label key={v} className="flex min-h-12 cursor-pointer items-center justify-center rounded-xs border border-muted text-small has-checked:border-text has-checked:bg-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                <input type="radio" name="visitType" value={v} defaultChecked={v === "onsite"} className="sr-only" />
                {t(`visit_${v}`)}
              </label>
            ))}
          </div>
          {bad("visitType") && <p className="border-s-2 border-status-reserved ps-2 text-small">{t("err_visit_type")}</p>}
        </fieldset>

        <Turnstile
          key={attempt}
          // Turnstile retries failed challenges on its own, so a later token clears the notice.
          onToken={(t) => {
            setToken(t);
            if (t) setWidgetFailed(false);
          }}
          onError={() => {
            setToken(null);
            setWidgetFailed(true);
          }}
        />
        <button type="submit" disabled={pending || !token} className={buttonClass(blocked ? "outline" : "primary", "disabled:opacity-60")}>
          {t("enquiry_submit")}
        </button>
      </form>

      {!blocked && (
        <div className="flex flex-col gap-4 max-lg:order-first max-lg:flex-col-reverse">
          <p className="label text-center text-muted">{t("enquiry_or")}</p>
          {whatsapp}
        </div>
      )}
    </div>
  );
}
