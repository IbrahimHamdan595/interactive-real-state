"use client";

import { createContext, use, useRef, useState, ViewTransition, type ReactNode, type RefObject } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { Render } from "@/data/types";

// The screen's stage frame and the render it shows, for the zoom (useZoomNavigate). One stage per screen,
// held by the locale layout's StageProvider so controls outside the stage (picker rows, panels) reach it too.
export type StageHandle = { el: HTMLDivElement; render: Render; setBusy: (busy: boolean) => void };
export const StageContext = createContext<{ stageRef: RefObject<StageHandle | null> }>({ stageRef: { current: null } });

export function StageProvider({ children }: { children: ReactNode }) {
  const stageRef = useRef<StageHandle>(null);
  return <StageContext value={{ stageRef }}>{children}</StageContext>;
}

// `children` are layers in the render's pixel space (hotspots, dots): they share the cover box and zoom with the image.
// The scrims sit between the two zooming layers and stay still, so the interface over them stays legible mid-zoom.
export function Stage({
  render,
  alt,
  preload,
  transitionClass = "stage-crossfade",
  endScrim,
  children,
}: {
  render: Render;
  alt: string;
  preload?: boolean;
  transitionClass?: "stage-crossfade" | "room-fade";
  /** Desktop: a scrim along the end edge, under the Tower's FloorIndex. */
  endScrim?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations();
  const { stageRef } = use(StageContext);
  // Set by useZoomNavigate when the next still takes over 300 ms to decode; a new screen starts idle.
  const [busy, setBusy] = useState(false);
  return (
    // The whole frame is the snapshot, so the cross-fade starts from the zoomed view rather than un-zooming.
    <ViewTransition name="stage" share={transitionClass} default="none">
      <div
        ref={(el) => {
          stageRef.current = el && { el, render, setBusy };
        }}
        className="fixed inset-0 overflow-hidden bg-ink"
      >
        <div data-zoom className="absolute inset-0">
          <Image src={render.src} alt={alt} fill sizes="100vw" preload={preload} className="object-cover" />
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-ink/88 to-ink/0" />
        {/* Phones: the bottom controls (picker peek, RoomBar) cover the first 120 px, so the 240 px fade starts above them. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-90 bg-linear-to-t from-ink/88 from-33% to-ink/0 lg:h-60 lg:from-0%" />
        {endScrim && (
          <div aria-hidden className="pointer-events-none absolute inset-y-0 end-0 hidden w-60 bg-linear-to-l from-ink/88 to-ink/0 lg:block rtl:bg-linear-to-r" />
        )}
        <div data-zoom className="absolute inset-0">
          {children}
        </div>
        {busy && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            {/* An ink chip keeps the thin ring legible over any render. */}
            <span aria-hidden className="grid size-12 place-items-center rounded-xs bg-ink/60">
              <span className="size-6 animate-spin rounded-full border border-text/25 border-t-text motion-reduce:animate-none" />
            </span>
          </div>
        )}
        {/* Announced politely; no aria-busy on the frame, which would hold the announcement back. */}
        <p role="status" className="sr-only">
          {busy ? t("stage_loading") : ""}
        </p>
      </div>
    </ViewTransition>
  );
}

// The screen's interface over the stage (titles, lists, panels, sheets) as one named layer: the level change
// cross-fades it above the stage instead of hiding it under the stage's snapshot. Full-screen and click-through,
// so taps reach the hotspots; each control opts back in with pointer-events-auto.
export function StageOverlay({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="stage-ui" share="stage-crossfade" default="none">
      <div className="pointer-events-none fixed inset-0">{children}</div>
    </ViewTransition>
  );
}
