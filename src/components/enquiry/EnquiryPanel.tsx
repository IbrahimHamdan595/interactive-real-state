"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { EnquiryForm } from "@/components/enquiry/EnquiryForm";

// Side panel from the end edge on desktop, a full-screen sheet on phones. The form mounts only while open, so each opening starts blank.
export function EnquiryPanel({
  open,
  onClose,
  unitCode,
  summary,
  whatsappHref,
}: {
  open: boolean;
  onClose: () => void;
  unitCode?: string;
  summary: string;
  whatsappHref: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useTranslations();
  const titleId = useId();
  const downOnBackdrop = useRef(false);

  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={(e) => {
        // React bubbles close to ancestor dialogs (the Coming soon panel), which would close them too.
        e.stopPropagation();
        onClose();
      }}
      onPointerDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Only a press that started on the backdrop closes: a drag out of a field must not.
        if (e.target === e.currentTarget && downOnBackdrop.current) e.currentTarget.close();
      }}
      className="m-0 h-dvh max-h-none overflow-y-auto w-full max-w-none bg-surface p-0 text-text backdrop:bg-ink/60 lg:ms-auto lg:w-110 lg:border-s lg:border-muted"
    >
      {open && (
        <div className="flex min-h-full flex-col gap-6 p-4 lg:p-6">
          <div className="flex items-start gap-4">
            <h2 id={titleId} className="display me-auto text-display-md">
              {t("enquiry_title")}
            </h2>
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
          <EnquiryForm unit={unitCode} summary={summary} whatsappHref={whatsappHref} />
        </div>
      )}
    </dialog>
  );
}
