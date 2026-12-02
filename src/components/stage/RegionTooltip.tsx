"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { placeBeside, type BBox } from "@/lib/geometry";

// Visual only (aria-hidden): the region's aria-label already says the same thing.
export function RegionTooltip({
  anchor,
  bounds,
  open,
  children,
}: {
  anchor: BBox;
  bounds: { width: number; height: number };
  open: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const { x, y } = placeBeside(anchor, { width: el.offsetWidth, height: el.offsetHeight }, bounds);
    // Screen pixels measured off the render, which never mirrors: physical left/top on purpose.
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }, [anchor, bounds]);
  return (
    <div
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute flex w-max max-w-72 flex-col gap-1 rounded-xs border border-line bg-surface px-4 py-3 transition-opacity duration-150 starting:opacity-0 ${open ? "opacity-100" : "opacity-0"}`}
    >
      {children}
    </div>
  );
}
