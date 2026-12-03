"use client";

import { createContext, use, useRef, useState, ViewTransition, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Render } from "@/data/types";

// The screen's stage frame and the render it shows, for the zoom (useZoomNavigate). One stage per screen.
export type StageHandle = { el: HTMLDivElement; render: Render };
type Nav = {
  stageRef: RefObject<StageHandle | null>;
  /** The href a `go` is leaving while it waits, so a second tap anywhere on that screen is ignored. */
  leavingRef: RefObject<string | null>;
  /** Next stills being decoded, by href. */
  decodesRef: RefObject<Map<string, Promise<void>>>;
  /** The pathname whose `go` waits past the notice time (the spinner), or null. */
  setSlow: Dispatch<SetStateAction<string | null>>;
};
export const StageContext = createContext<Nav>({
  stageRef: { current: null },
  leavingRef: { current: null },
  decodesRef: { current: new Map() },
  setSlow: () => {},
});

// Held by the locale layout, so every control on a screen shares one guard, one decode cache and one spinner,
// with or without a <Stage> (the Residence has none): picker rows, panels, room dots and rows all reach it.
export function StageProvider({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const stageRef = useRef<StageHandle>(null);
  const leavingRef = useRef<string>(null);
  const decodesRef = useRef(new Map<string, Promise<void>>());
  const [slow, setSlow] = useState<string | null>(null);
  // Only on the screen being left: if the visitor navigates elsewhere meanwhile, the spinner goes with it.
  const busy = slow === usePathname();
  return (
    <StageContext value={{ stageRef, leavingRef, decodesRef, setSlow }}>
      {children}
      {busy && (
        <div className="pointer-events-none fixed inset-0 z-30 grid place-items-center">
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
    </StageContext>
  );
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
  const { stageRef } = use(StageContext);
  return (
    // The whole frame is the snapshot, so the cross-fade starts from the zoomed view rather than un-zooming.
    <ViewTransition name="stage" share={transitionClass} default="none">
      <div
        ref={(el) => {
          stageRef.current = el && { el, render };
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
