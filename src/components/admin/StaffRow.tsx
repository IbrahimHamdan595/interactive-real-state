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
      <tr className="border-b border-line">
        <td colSpan={3} className="py-3">
          <p role="status" className="text-small text-text">
            Removed <Ltr>{removed.email}</Ltr>. Their admin access ended now. Next: remove the email from the Access policy and revoke their sessions (Zero Trust → Access → Users → Revoke).
          </p>
        </td>
      </tr>
    );

  const saveNote = saving ? "Saving…" : saved?.ok ? "Saved" : saved ? "Not saved. Try again." : "";
  const removeNote = removed && !removed.ok ? "Not removed. Try again." : "";
  return (
    <>
      <tr className="border-b border-line">
        <th scope="row" className="min-w-0 break-all py-2 pe-3 text-start text-body font-normal">
          <Ltr>{email}</Ltr>
          {isSelf && <span className="ms-2 text-small text-muted">you</span>}
        </th>
        <td className="py-2 pe-4">
          {isSelf ? (
            <span className="text-small text-muted">{role}</span>
          ) : (
            <form action={save} className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
              <input type="hidden" name="email" value={email} />
              {/* key: a form reset returns a mounted select to its first defaultValue, so a new role remounts it. */}
              <select key={role} name="role" defaultValue={role} aria-label={`Role for ${email}`} className={input}>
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
          )}
          {saveNote && (
            <p role="status" className="mt-1 text-small text-text">
              {saveNote}
            </p>
          )}
        </td>
        <td className="py-2">
          {!isSelf && !confirming && (
            <button type="button" onClick={() => setConfirming(true)} aria-label={`Remove ${email}`} className={buttonClass("outline")}>
              Remove
            </button>
          )}
          {removeNote && (
            <p role="status" className="mt-1 text-small text-text">
              {removeNote}
            </p>
          )}
        </td>
      </tr>
      {confirming && (
        <tr className="border-b border-line">
          <td colSpan={3} className="pb-3">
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
          </td>
        </tr>
      )}
    </>
  );
}
