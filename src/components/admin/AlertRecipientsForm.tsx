"use client";

import { useActionState } from "react";
import { saveAlertRecipients } from "@/app/admin/alerts-actions";
import { buttonClass } from "@/components/ui/button";
import type { Recipients } from "@/lib/leads";

const area = "min-h-24 w-full rounded-xs border border-muted bg-ink px-3 py-2 text-body text-text";

export function AlertRecipientsForm({ initial }: { initial: Recipients }) {
  const [res, save, saving] = useActionState(saveAlertRecipients, null);
  return (
    <section aria-labelledby="alerts-h" className="flex flex-col gap-3">
      <h2 id="alerts-h" className="text-body font-medium">
        Lead alerts
      </h2>
      <form action={save} className="flex max-w-xl flex-col gap-3">
        <label className="flex flex-col gap-1 text-small text-muted">
          Alert emails, one per line
          <textarea name="emails" dir="ltr" rows={4} defaultValue={initial.emails.join("\n")} autoComplete="off" className={area} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          WhatsApp numbers, one per line
          <textarea name="numbers" dir="ltr" rows={4} defaultValue={initial.whatsappNumbers.join("\n")} autoComplete="off" className={area} />
        </label>
        <p className="text-small text-muted">Emails go out now. WhatsApp alerts start once the Meta template is approved.</p>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className={buttonClass("outline", "disabled:opacity-50")}>
            Save alerts
          </button>
          <p role="status" className={`min-h-5 text-small text-text ${res && !res.ok ? "border-s-2 border-status-reserved ps-2" : ""}`}>
            {saving ? "Saving…" : (res?.message ?? "")}
          </p>
        </div>
      </form>
    </section>
  );
}
