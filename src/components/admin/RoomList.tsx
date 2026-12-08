"use client";

import { useActionState, useId, useState } from "react";
import { removeRoom, saveRoomName, setImage } from "@/app/admin/content-actions";
import { buttonClass } from "@/components/ui/button";
import type { L10n, Render } from "@/data/types";
import { ImageSlot } from "./ImageSlot";

const input = "min-h-11 w-full rounded-xs border border-muted bg-ink px-3 text-body text-text";
type Room = { slug: string; name: L10n; image: Render };

// Each form keeps its own status line, so one form's result never hides another's.
function RoomRow({ building, type, room }: { building: string; type: string; room: Room }) {
  const id = useId();
  const [saved, save, saving] = useActionState(saveRoomName.bind(null, building, type, room.slug), null);
  const [removed, remove, removing] = useActionState(removeRoom.bind(null, building, type, room.slug), null);
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex flex-col gap-3 border-b border-line pb-4">
      <form action={save} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-small text-muted">
          Name (English)
          <input name="name_en" defaultValue={room.name.en} required maxLength={80} className={input} />
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-small text-muted">
          Name (Arabic)
          <input name="name_ar" defaultValue={room.name.ar} required maxLength={80} lang="ar" dir="rtl" className={`${input} font-arabic`} />
        </label>
        <button type="submit" disabled={saving} aria-label={`Save ${room.name.en}`} className={buttonClass("outline", "disabled:opacity-50")}>
          Save
        </button>
      </form>
      <p role="status" className="min-h-5 text-small text-text">
        {saving ? "Saving…" : saved?.message}
      </p>
      <ImageSlot label={`${room.name.en} still`} render={room.image} assign={setImage.bind(null, { kind: "room", building, type, room: room.slug })} />
      {confirming ? (
        <form action={remove} className="flex flex-wrap items-center gap-3" aria-labelledby={id}>
          <p id={id} className="text-small text-text">
            Remove {room.name.en}? Its still stays in storage.
          </p>
          <button type="submit" disabled={removing} aria-label={`Confirm remove ${room.name.en}`} className={buttonClass("primary", "disabled:opacity-50")}>
            Remove
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={buttonClass("outline")}>
            Cancel
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} aria-label={`Remove ${room.name.en}`} className={buttonClass("outline", "w-fit")}>
          Remove
        </button>
      )}
      <p role="status" className="min-h-5 text-small text-text">
        {removed?.message}
      </p>
    </li>
  );
}

export function RoomList({ building, type, rooms }: { building: string; type: string; rooms: Room[] }) {
  return (
    <section aria-labelledby="rooms-h" className="flex flex-col gap-3">
      <h2 id="rooms-h" className="text-body font-medium">
        Rooms
      </h2>
      {rooms.length === 0 && <p className="text-small text-muted">No rooms yet.</p>}
      <ul className="flex flex-col gap-4">
        {rooms.map((r) => (
          <RoomRow key={r.slug} building={building} type={type} room={r} />
        ))}
      </ul>
    </section>
  );
}
