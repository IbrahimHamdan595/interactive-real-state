"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { ActionPair } from "@/components/ui/ActionPair";

// An unpublished building: its name, "Coming soon", and the two ways to ask about it.
export function ComingSoonPanel({
  name,
  whatsappNumber,
  open,
  onClose,
}: {
  name: string;
  whatsappNumber: string;
  open: boolean;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useTranslations();
  const nameId = useId();

  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={nameId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-110 rounded-xs border border-line bg-surface p-0 text-text backdrop:bg-ink/60"
    >
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-start gap-4">
          <div className="me-auto flex flex-col gap-2">
            <h2 id={nameId} className="display text-display-md">
              {name}
            </h2>
            <p className="label text-muted">{t("coming_soon")}</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t("close")}
            className="flex size-11 shrink-0 items-center justify-center rounded-xs border border-muted hover:border-text"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="M4 4l12 12M16 4L4 16" />
            </svg>
          </button>
        </div>
        <ActionPair
          whatsappNumber={whatsappNumber}
          whatsappText={t("whatsapp_message_building", { building: name })}
          enquiry={{ summary: name }}
        />
      </div>
    </dialog>
  );
}
