"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { addRoom } from "@/app/admin/content-actions";
import { buttonClass } from "@/components/ui/button";
import { Ltr } from "@/components/ui/Ltr";
import { useUpload } from "./useUpload";

const input = "min-h-11 w-full rounded-xs border border-muted bg-ink px-3 text-body text-text";

// The still uploads first; the room is written only once the upload is confirmed.
export function AddRoomForm({ building, type }: { building: string; type: string }) {
  const router = useRouter();
  const { upload, progress } = useUpload();
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = saving || progress !== null;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("still");
    if (!(file instanceof File) || !file.size) return setNote("Choose a still for the room.");
    setNote(null);
    setSaving(true);
    try {
      const up = await upload(file);
      if (!up.ok) return setNote(up.message);
      data.delete("still");
      data.set("key", up.key);
      const res = await addRoom(building, type, data);
      setNote(res?.message ?? "Not saved. Try again.");
      if (res?.ok) {
        form.reset();
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-xs border border-line bg-surface p-4">
      <h2 className="text-body font-medium">Add a room</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-small text-muted">
          Name (English)
          <input name="name_en" required maxLength={80} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Name (Arabic)
          <input name="name_ar" required maxLength={80} lang="ar" dir="rtl" className={`${input} font-arabic`} />
        </label>
        <label className="flex flex-col gap-1 text-small text-muted">
          Still (JPEG, PNG or WebP)
          <input name="still" type="file" accept="image/jpeg,image/png,image/webp" required className={`${input} py-2`} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className={buttonClass("outline", "disabled:opacity-50")}>
          Add room
        </button>
        <p role="status" className="min-h-5 text-small text-muted">
          {progress !== null ? (
            <>
              Uploading <Ltr>{`${progress}%`}</Ltr>
            </>
          ) : (
            note && <span className="text-text">{note}</span>
          )}
        </p>
      </div>
    </form>
  );
}
