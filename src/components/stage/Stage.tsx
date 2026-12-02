"use client";

import { createContext, useRef, type ReactNode, type RefObject } from "react";
import Image from "next/image";
import type { Render } from "@/data/types";

// The element that moves during a zoom (Task 6): the render plus everything drawn in its pixel space.
export const StageContext = createContext<{ stageRef: RefObject<HTMLDivElement | null> }>({ stageRef: { current: null } });

// `children` are layers in the render's pixel space (hotspots, dots): they share the cover box and zoom with the image.
export function Stage({ render, alt, preload, children }: { render: Render; alt: string; preload?: boolean; children?: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  return (
    <StageContext value={{ stageRef }}>
      <div className="fixed inset-0 overflow-hidden bg-ink">
        <div ref={stageRef} className="absolute inset-0">
          <Image src={render.src} alt={alt} fill sizes="100vw" preload={preload} className="object-cover" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-ink/88 to-ink/0" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-linear-to-t from-ink/88 to-ink/0" />
          {children}
        </div>
      </div>
    </StageContext>
  );
}
