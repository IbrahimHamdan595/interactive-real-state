"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Ltr } from "@/components/ui/Ltr";
import type { Render } from "@/data/types";
import { buttonClass } from "@/components/ui/button";
import imageLoader from "@/lib/image-loader";
import { useUpload } from "./useUpload";

type Assigned = { ok: boolean; aspectChanged?: boolean };

export function ImageSlot({ label, render, assign }: { label: string; render: Render | null; assign: (key: string) => Promise<Assigned> }) {
  const router = useRouter();
  const id = useId();
  const { upload, progress } = useUpload();
  const [note, setNote] = useState<{ text: string; warn?: string } | null>(null);
  const busy = progress !== null;

  async function onPick(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // the same file can be picked again
    if (!file) return;
    setNote(null);
    const up = await upload(file);
    if (!up.ok) return setNote({ text: up.message });
    const saved = await assign(up.key);
    if (!saved.ok) return setNote({ text: "Upload failed. Try again." });
    setNote({ text: "Saved", warn: saved.aspectChanged ? "The new image has a different shape. Check the outlines." : undefined });
    router.refresh();
  }

  return (
    <section aria-labelledby={`${id}-h`} className="flex flex-col gap-3 rounded-xs border border-line bg-surface p-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-xs border border-line bg-ink sm:w-64 sm:shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- admin preview; plain img so the loader's ?w= size is used */}
        {render ? <img src={imageLoader({ src: render.src, width: 960 })} alt={`Current ${label}`} width={render.width} height={render.height} className="size-full object-cover" /> : <span className="text-small text-muted">No image yet</span>}
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h2 id={`${id}-h`} className="text-body font-medium">
          {label}
        </h2>
        <p className="text-small text-muted">{render ? <Ltr>{`${render.width} × ${render.height}`}</Ltr> : "—"}</p>
        <label htmlFor={id} className={buttonClass("outline", `w-fit cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${busy ? "opacity-50" : ""}`)}>
          {render ? "Replace image" : "Upload image"}
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => onPick(e.currentTarget)} className="sr-only" />
        </label>
        <p role="status" className="min-h-5 text-small text-muted">
          {busy ? (
            <>
              Uploading <Ltr>{`${progress}%`}</Ltr>
            </>
          ) : (
            note && <span className="text-text">{note.text}</span>
          )}
        </p>
        {note?.warn && <p role="alert" className="text-small text-text">{note.warn}</p>}
      </div>
    </section>
  );
}
