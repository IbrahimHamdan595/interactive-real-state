"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from "motion/react";
import { nearestSnap } from "@/lib/sheet";

// Until measured (and on the server): about the height of the card's peek block.
const PEEK_FALLBACK = 184;
const STIFFNESS = 400;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Phones: a bottom sheet with peek, half and full snaps. The peek ends 16 px below the child marked
// `data-sheet-peek`. y is the offset from peek: 0 at peek, negative above it.
// Desktop (lg): the same element is a static panel, so the card renders once.
export function DraggableSheet({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  const sheet = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const y = useMotionValue(0);
  const controls = useDragControls();
  const reduce = useReducedMotion();
  const [peek, setPeek] = useState(PEEK_FALLBACK);
  const [snaps, setSnaps] = useState([0, 0, 0]); // peek, half, full
  const [at, setAt] = useState(0);
  const atRef = useRef(0);

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const s = sheet.current!;
      const marker = s.querySelector("[data-sheet-peek]");
      if (!marker || getComputedStyle(s).position !== "fixed") return; // desktop panel
      const p = Math.round(marker.getBoundingClientRect().bottom - s.getBoundingClientRect().top + 16);
      const next = [0, Math.min(0, p - window.innerHeight / 2), p - s.offsetHeight];
      setPeek(p);
      setSnaps(next);
      y.set(next[atRef.current]);
    });
    ro.observe(sheet.current!);
    ro.observe(content.current!); // the card grows when its fonts arrive
    return () => ro.disconnect();
  }, [y]);

  const snap = (i: number) => {
    atRef.current = i;
    setAt(i);
    const to = snaps[i];
    // A critically damped spring overshoots only when released faster than ω·distance toward the target; cap it there.
    const reach = Math.sqrt(STIFFNESS) * Math.abs(to - y.get());
    const velocity = clamp(y.getVelocity(), -reach, reach);
    animate(y, to, reduce ? { duration: 0 } : { type: "spring", stiffness: STIFFNESS, damping: 40, velocity });
  };

  return (
    <motion.section
      ref={sheet}
      aria-label={label}
      drag="y"
      dragControls={controls}
      dragListener={false}
      dragMomentum={false}
      dragElastic={0.1}
      dragConstraints={{ top: snaps[2], bottom: 0 }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_, info) => {
        const to = nearestSnap(y.get(), info.velocity.y, snaps);
        snap(snaps.indexOf(to));
      }}
      onFocus={(e) => {
        // Keyboard focus below the screen's edge (rooms at peek) opens the sheet fully.
        if (e.target.matches(":focus-visible") && e.target.getBoundingClientRect().bottom > window.innerHeight) snap(2);
      }}
      style={{ y, top: `calc(100dvh - ${peek}px)` }}
      className={`fixed inset-x-0 z-10 flex h-[88dvh] flex-col rounded-t-xs border-t border-line bg-surface lg:static lg:h-auto lg:transform-none! ${className}`}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={at > 0}
        onPointerDown={(e) => {
          dragged.current = false;
          controls.start(e);
        }}
        onClick={() => {
          if (!dragged.current) snap((at + 1) % 3);
        }}
        onKeyDown={(e) => {
          const step = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          snap(clamp(at + step, 0, 2));
        }}
        className="flex h-11 w-full shrink-0 touch-none items-center justify-center lg:hidden"
      >
        <span aria-hidden className="h-1 w-8 rounded-xs bg-muted" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div ref={content}>{children}</div>
      </div>
    </motion.section>
  );
}
