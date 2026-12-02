"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from "motion/react";
import { Link } from "@/i18n/navigation";
import { nearestSnap, sheetTravel } from "@/lib/sheet";
import { takeOverClick } from "./useZoomNavigate";

// A row with both `href` and `onSelect` is a real link whose plain click runs `onSelect` (a zoom or a decode wait first).
export type PickerRow = { id: string; primary: ReactNode; secondary: ReactNode; href?: string; onSelect?: () => void; onIntent?: () => void };

const PEEK = 120;
const rowClass = "flex h-14 w-full items-center gap-4 border-t border-line text-start";

// The phone's primary control: peeks 120 px above the bottom edge, drags up to 70% of the viewport.
// y is the offset from peek: 0 at peek, -travel when open.
export function PickerSheet({ title, rows, defaultOpen }: { title: string; rows: PickerRow[]; defaultOpen?: boolean }) {
  const sheet = useRef<HTMLElement>(null);
  const dragged = useRef(false);
  const opened = useRef(false); // defaultOpen applies to the first measure only
  const y = useMotionValue(0);
  const controls = useDragControls();
  const reduce = useReducedMotion();
  const [travel, setTravel] = useState(0);
  const [open, setOpen] = useState(!!defaultOpen);
  const listId = useId();

  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => {
      const t = sheetTravel((entry.target as HTMLElement).offsetHeight, PEEK);
      if (t === null) return;
      setTravel(t);
      if (y.get() < 0) y.set(-t);
      else if (defaultOpen && !opened.current) y.set(-t);
      opened.current = true;
    });
    ro.observe(sheet.current!);
    return () => ro.disconnect();
  }, [y, defaultOpen]);

  const snap = (to: number) => {
    setOpen(to < 0);
    animate(y, to, reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 40 });
  };

  return (
    <motion.section
      ref={sheet}
      aria-label={title}
      drag="y"
      dragControls={controls}
      dragListener={false}
      dragMomentum={false}
      dragElastic={0.1}
      dragConstraints={{ top: -travel, bottom: 0 }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_, info) => snap(nearestSnap(y.get(), info.velocity.y, [0, -travel]))}
      style={{ y }}
      className="pointer-events-auto fixed inset-x-0 top-[calc(100dvh-120px)] z-10 flex h-[70dvh] flex-col rounded-t-xs border-t border-line bg-surface lg:hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onPointerDown={(e) => {
          dragged.current = false;
          controls.start(e);
        }}
        onClick={() => {
          if (!dragged.current) snap(open ? 0 : -travel);
        }}
        className="flex w-full shrink-0 touch-none flex-col gap-3 px-4 pt-2 pb-4 text-start"
      >
        <span aria-hidden className="h-1 w-8 self-center rounded-xs bg-muted" />
        <span className="label text-muted">{title}</span>
      </button>
      <ul
        id={listId}
        onFocus={(e) => {
          // Keyboard focus on a hidden row opens the sheet; a tap on a visible row just follows it.
          if (!open && e.target.matches(":focus-visible")) snap(-travel);
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
      >
        {rows.map((r) => {
          const inner = (
            <>
              <span className="display min-w-0 truncate text-display-md leading-none">{r.primary}</span>
              <span className="ms-auto shrink-0 text-small text-muted">{r.secondary}</span>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden className="shrink-0 text-muted rtl:-scale-x-100">
                <path d="M6 3l5 5-5 5" />
              </svg>
            </>
          );
          return (
            <li key={r.id}>
              {r.href ? (
                <Link
                  href={r.href}
                  onClick={r.onSelect && ((e) => takeOverClick(e, r.onSelect!))}
                  onPointerEnter={r.onIntent}
                  onPointerDown={r.onIntent}
                  className={rowClass}
                >
                  {inner}
                </Link>
              ) : (
                <button type="button" onClick={r.onSelect} onPointerEnter={r.onIntent} onPointerDown={r.onIntent} className={rowClass}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </motion.section>
  );
}
