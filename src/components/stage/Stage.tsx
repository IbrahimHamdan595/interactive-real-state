"use client";

import { createContext, use, useRef, ViewTransition, type ReactNode, type RefObject } from "react";
import Image from "next/image";
import type { Render } from "@/data/types";

// The screen's stage frame and the render it shows, for the zoom (useZoomNavigate). One stage per screen,
// held by the locale layout's StageProvider so controls outside the stage (picker rows, panels) reach it too.
export type StageHandle = { el: HTMLDivElement; render: Render };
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
  children,
}: {
  render: Render;
  alt: string;
  preload?: boolean;
  transitionClass?: "stage-crossfade" | "room-fade";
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
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-linear-to-t from-ink/88 to-ink/0" />
        <div data-zoom className="absolute inset-0">
          {children}
        </div>
      </div>
    </ViewTransition>
  );
}
