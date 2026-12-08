"use client";

import { useActionState } from "react";
import { saveStaff } from "@/app/admin/users/actions";
import { buttonClass } from "@/components/ui/button";
import { Ltr } from "@/components/ui/Ltr";
import { ROLES } from "@/lib/staff";
import { SELF_COPY } from "./StaffRow";

const input = "min-h-11 rounded-xs border border-muted bg-ink px-3 text-body text-text";

export function AddStaffForm() {
  const [res, add, adding] = useActionState(saveStaff, null);
  return (
    <section aria-labelledby="add-h" className="flex flex-col gap-3">
      <h2 id="add-h" className="text-body font-medium">
        Add staff
      </h2>
      <form action={add} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-small text-muted">
          Email
          <input name="email" type="email" required autoComplete="off" className={`${input} w-full`} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Role
          <select name="role" defaultValue="sales" className={input}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={adding} className={buttonClass("outline", "disabled:opacity-50")}>
          Add staff
        </button>
      </form>
      <p role="status" className="min-h-5 text-small text-text">
        {adding
          ? "Adding…"
          : res?.ok ? (
              <>
                Added <Ltr>{res.email}</Ltr> as {res.role}. Next: add this email to the Access policy (Zero Trust → Access → Applications → Compound admin → Policies). While the Google OAuth client is in Testing mode, also add them as a Google test user.
              </>
            )
          : res?.error === "self" ? SELF_COPY
          : res ? "Enter a valid email and pick a role. Not added."
          : ""}
      </p>
    </section>
  );
}
