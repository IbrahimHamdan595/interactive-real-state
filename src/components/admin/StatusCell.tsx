"use client";

import { useActionState, useState, type KeyboardEvent } from "react";
import { setUnitStatus } from "@/app/admin/actions";
import { buttonClass } from "@/components/ui/button";
import { statusDot } from "@/components/ui/StatusLabel";
import type { Status } from "@/data/types";
import { STATUSES } from "@/lib/filters";

const label: Record<Status, string> = { available: "Available", reserved: "Reserved", sold: "Sold" };

// A server action on the form: it saves without JavaScript too, and the page re-renders with the new status.
export function StatusCell({ code, status }: { code: string; status: Status }) {
  const [state, action, pending] = useActionState(setUnitStatus, null);
  const [edited, setEdited] = useState(false); // a new choice hides the last result, so "Saved" never sits beside an unsaved value
  // Enter on a select does nothing by default; Space and the arrows still open and change it.
  const submitOnEnter = (e: KeyboardEvent<HTMLSelectElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  };
  return (
    <form action={action} onChange={() => setEdited(true)} onSubmit={() => setEdited(false)} className="flex items-center gap-2">
      <input type="hidden" name="code" value={code} />
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${statusDot[status]}`} />
      {/* key: React resets the form after a save, and a mounted select resets to its first default, not the new status */}
      <select key={status} name="status" defaultValue={status} aria-label={`Status of ${code}`} disabled={pending} onKeyDown={submitOnEnter} className="min-h-11 rounded-xs border border-muted bg-ink px-3 text-small text-text">
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {label[s]}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} aria-label={`Save ${code}`} className={buttonClass("outline", "disabled:opacity-50")}>
        Save
      </button>
      <span role="status" className={`min-w-16 text-small ${state?.ok === false ? "text-text" : "text-muted"}`}>
        {pending ? "Saving…" : state && !edited && (state.ok ? "Saved" : "Not saved")}
      </span>
    </form>
  );
}
