"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Render } from "@/data/types";
import { pathBBox, type BBox } from "@/lib/geometry";
import { RegionTooltip } from "./RegionTooltip";

export type Region = { id: string; d: string; ariaLabel: string; tooltip: ReactNode; comingSoon?: boolean };

type Tip = { id: string; anchor: BBox; bounds: { width: number; height: number }; open: boolean };

const rest = (active: boolean, comingSoon?: boolean) =>
  active
    ? "fill-accent/25 stroke-accent stroke-2"
    : comingSoon
      ? "fill-transparent stroke-muted stroke-1 [stroke-dasharray:6_4]"
      : "fill-transparent stroke-transparent stroke-1";

export function HotspotLayer({
  render,
  regions,
  activeId,
  onActivate,
  onIntent,
}: {
  render: Render;
  regions: Region[];
  activeId?: string;
  onActivate: (id: string, box: BBox) => void;
  onIntent?: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  const show = (id: string, el: Element) => {
    const b = box.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setTip({
      id,
      open: true,
      anchor: { x: r.left - b.left, y: r.top - b.top, width: r.width, height: r.height },
      bounds: { width: b.width, height: b.height },
    });
  };
  const hide = (id: string) => setTip((t) => (t?.id === id ? { ...t, open: false } : t));
  const activate = (r: Region) => {
    setTip(null); // the tooltip sits in the zooming layer; drop it before the zoom
    onActivate(r.id, pathBBox(r.d));
  };
  const tipRegion = tip && regions.find((r) => r.id === tip.id);

  return (
    <div ref={box} className="absolute inset-0">
      {/* Same box and cover crop as the image, so regions never need recalculating. */}
      <svg
        viewBox={`0 0 ${render.width} ${render.height}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {regions.map((r) => (
          <path
            key={r.id}
            d={r.d}
            role="button"
            tabIndex={0}
            aria-label={r.ariaLabel}
            vectorEffect="non-scaling-stroke"
            className={`cursor-pointer transition-[fill,stroke] duration-150 not-focus-visible:outline-none hover:fill-accent/25 hover:stroke-accent focus-visible:fill-accent/25 focus-visible:stroke-accent ${rest(r.id === activeId, r.comingSoon)}`}
            onClick={() => activate(r)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                activate(r);
              }
            }}
            onPointerEnter={(e) => {
              onIntent?.(r.id);
              if (e.pointerType === "mouse") show(r.id, e.currentTarget);
            }}
            onPointerDown={() => onIntent?.(r.id)}
            onPointerLeave={() => hide(r.id)}
            onFocus={(e) => {
              // A tap also focuses the path; only keyboard focus gets the tooltip.
              if (e.currentTarget.matches(":focus-visible")) show(r.id, e.currentTarget);
            }}
            onBlur={() => hide(r.id)}
          />
        ))}
      </svg>
      {tip && tipRegion && (
        <RegionTooltip anchor={tip.anchor} bounds={tip.bounds} open={tip.open}>
          {tipRegion.tooltip}
        </RegionTooltip>
      )}
    </div>
  );
}
