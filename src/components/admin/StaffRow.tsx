"use client";

import { useActionState, useId, useState } from "react";
import { removeStaff, saveStaff } from "@/app/admin/users/actions";
import { buttonClass } from "@/components/ui/button";
import { Ltr } from "@/components/ui/Ltr";
import { ROLES } from "@/lib/staff";
import type { Role } from "@/server/auth";

export const SELF_COPY = "You can't change or remove your own access.";
const input = "min-h-11 rounded-xs border border-muted bg-ink px-3 text-body text-text";

// Each form keeps its own status line, so one result never hides another.
export function StaffRow({ email, role, isSelf }: { email: string; role: Role; isSelf: boolean }) {
  const id = useId();
  const [saved, save, saving] = useActionState(saveStaff, null);
  const [removed, remove, removing] = useActionState(removeStaff, null);
  const [confirming, setConfirming] = useState(false);

  if (removed?.ok)
    return (
      <li className="border-b border-line py-3">
        <p role="status" className="text-small text-text">
          Removed <Ltr>{removed.email}</Ltr>. Their admin access ended now. Next: remove the email from the Access policy and revoke their sessions (Zero Trust → Access → Users → Revoke).
        </p>
      </li>
    );

  return (
    <li className="flex flex-col gap-2 border-b border-line py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1 basis-56 break-all text-body">
          <Ltr>{email}</Ltr>
          {isSelf && <span className="ms-2 text-small text-muted">you</span>}
        </span>
        {isSelf ? (
          <span className="text-small text-muted">{role}</span>
        ) : (
          <>
            <form action={save} className="flex items-center gap-3">
              <input type="hidden" name="email" value={email} />
              <select name="role" defaultValue={role} aria-label={`Role for ${email}`} className={input}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={saving} aria-label={`Save role for ${email}`} className={buttonClass("outline", "disabled:opacity-50")}>
                Save
              </button>
            </form>
            {confirming ? (
              <form action={remove} className="flex flex-wrap items-center gap-3" aria-labelledby={id}>
                <input type="hidden" name="email" value={email} />
                <p id={id} className="text-small text-text">
                  Remove <Ltr>{email}</Ltr>? They lose admin access on their next request.
                </p>
                <button type="submit" disabled={removing} aria-label={`Confirm remove ${email}`} className={buttonClass("primary", "disabled:opacity-50")}>
                  Remove
                </button>
                <button type="button" onClick={() => setConfirming(false)} className={buttonClass("outline")}>
                  Cancel
                </button>
              </form>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} aria-label={`Remove ${email}`} className={buttonClass("outline")}>
                Remove
              </button>
            )}
          </>
        )}
      </div>
      <p role="status" className="min-h-5 text-small text-text">
        {saving ? "Saving…" : saved?.ok ? "Saved" : saved ? "Not saved. Try again." : ""}
      </p>
      <p role="status" className="min-h-5 text-small text-text">
        {removed && !removed.ok ? "Not removed. Try again." : ""}
      </p>
    </li>
  );
}
