"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { animate, motion, useDragControls, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { doubleTapZoom, pinchScale } from "@/lib/pinch";

type Point = { x: number; y: number };

const spread = ([a, b]: Point[]) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// The cutaway and its dots in one box with the render's aspect ratio, fitted inside the frame.
// On touch: two fingers scale (pinchScale), one finger pans with Motion drag inside bounds, a double tap
// zooms to 2× about the tapped point or back to 1× (doubleTapZoom), so one finger alone can zoom.
// Everything inside the box shares the one transform, so the dots stay on their rooms.
export function PinchPanStage({
  width,
  height,
  className = "",
  children,
}: {
  width: number;
  height: number;
  className?: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const controls = useDragControls();
  const reduce = useReducedMotion();
  const pointers = useRef(new Map<number, Point>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const lastTap = useRef(-Infinity);
  const [bounds, setBounds] = useState({ left: 0, right: 0, top: 0, bottom: 0 });
  // Room dots read --zoom to keep their size while the box scales.
  useMotionValueEvent(scale, "change", (s) => box.current?.style.setProperty("--zoom", String(s)));

  // How far the box may move at scale s before an edge comes inside the frame (0 while it fits).
  const limits = (s: number) => {
    const dx = Math.max(0, (box.current!.offsetWidth * s - frame.current!.offsetWidth) / 2);
    const dy = Math.max(0, (box.current!.offsetHeight * s - frame.current!.offsetHeight) / 2);
    return { left: -dx, right: dx, top: -dy, bottom: dy };
  };

  const toggleZoom = (e: PointerEvent) => {
    const f = frame.current!.getBoundingClientRect();
    const tap = { x: e.clientX - f.left - f.width / 2, y: e.clientY - f.top - f.height / 2 };
    const to = doubleTapZoom(scale.get(), tap, (s) => ({ x: limits(s).right, y: limits(s).bottom }));
    const transition = reduce ? { duration: 0 } : ({ type: "spring", stiffness: 400, damping: 40 } as const);
    animate(scale, to.scale, transition);
    animate(x, to.x, transition);
    animate(y, to.y, transition);
    setBounds(limits(to.scale));
    lastTap.current = -Infinity; // a third tap starts a new pair
  };

  const down = (e: PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      controls.cancel(); // the pinch takes over from a pan
      pinch.current = { distance: spread([...pointers.current.values()]), scale: scale.get() };
    } else if (pointers.current.size === 1) {
      if (e.timeStamp - lastTap.current < 300) return toggleZoom(e);
      lastTap.current = e.timeStamp;
      if (scale.get() > 1) controls.start(e);
    }
  };

  const move = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinch.current || pointers.current.size < 2) return;
    const s = pinchScale(pinch.current.distance, spread([...pointers.current.values()]), pinch.current.scale);
    const l = limits(s);
    // Scale about the frame's centre, then hold the box's edges outside the frame.
    x.set(clamp((x.get() * s) / scale.get(), l.left, l.right));
    y.set(clamp((y.get() * s) / scale.get(), l.top, l.bottom));
    scale.set(s);
  };

  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    setBounds(limits(scale.get()));
  };

  return (
    <div
      ref={frame}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={`grid touch-none place-items-center overflow-hidden [container-type:size] ${className}`}
    >
      <motion.div
        ref={box}
        dir="ltr"
        drag
        dragControls={controls}
        dragListener={false}
        dragConstraints={bounds}
        dragElastic={0.1}
        style={{ x, y, scale, aspectRatio: `${width} / ${height}`, width: `min(100cqw, ${(width / height) * 100}cqh)` }}
        className="relative"
      >
        {children}
      </motion.div>
    </div>
  );
}
