"use client";

import { useActionState, useState } from "react";
import { addFloor, removeFloor } from "@/app/admin/content-actions";
import { buttonClass } from "@/components/ui/button";
import { Ltr } from "@/components/ui/Ltr";

export function FloorList({ slug, floors }: { slug: string; floors: { number: number; drawn: boolean }[] }) {
  const [added, add, adding] = useActionState(addFloor.bind(null, slug), null);
  const [removed, remove, removing] = useActionState(removeFloor.bind(null, slug), null);
  const [confirming, setConfirming] = useState<number | null>(null);
  return (
    <section aria-labelledby="floors-h" className="flex flex-col gap-3">
      <h2 id="floors-h" className="text-body font-medium">
        Floors
      </h2>
      <ul className="flex flex-col">
        {floors.map((f) => (
          <li key={f.number} className="flex min-h-12 items-center justify-between gap-4 border-b border-line">
            <span className="flex items-center gap-4">
              <span className="w-20 text-body font-medium">
                Floor <Ltr>{f.number}</Ltr>
              </span>
              <span className="text-small text-muted">{f.drawn ? "drawn" : "not drawn"}</span>
            </span>
            {confirming === f.number ? (
              <form action={remove} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="number" value={f.number} />
                <span className="text-small text-text">Remove floor {f.number}? Its outline is deleted.</span>
                <button type="submit" disabled={removing} aria-label={`Confirm remove floor ${f.number}`} className={buttonClass("primary", "disabled:opacity-50")}>
                  Remove
                </button>
                <button type="button" onClick={() => setConfirming(null)} className={buttonClass("outline")}>
                  Cancel
                </button>
              </form>
            ) : (
              <button type="button" onClick={() => setConfirming(f.number)} aria-label={`Remove floor ${f.number}`} className={buttonClass("outline")}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <p role="status" className="min-h-5 text-small text-text">
        {removed?.message}
      </p>
      <form action={add} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-small text-muted">
          Floor number
          <input name="number" type="number" inputMode="numeric" min={-5} max={200} required className="min-h-11 w-32 rounded-xs border border-muted bg-ink px-3 text-body text-text" />
        </label>
        <button type="submit" disabled={adding} className={buttonClass("outline", "disabled:opacity-50")}>
          Add floor
        </button>
      </form>
      <p role="status" className="min-h-5 text-small text-text">
        {added?.message}
      </p>
    </section>
  );
}
