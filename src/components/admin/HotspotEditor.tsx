"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { buttonClass } from "@/components/ui/button";
import type { Render } from "@/data/types";
import type { Point } from "@/lib/geometry";
import { editorKey, toImagePoint, type Shape } from "@/lib/hotspots";

type Props = {
  render: Render;
  mode: "polygons" | "dots";
  shapes: { id: string; label: string; points: Point[] }[];
  save: (shapes: Shape[]) => Promise<{ ok: boolean }>;
};
type Item = Props["shapes"][number] & { closed: boolean };

const MAX_POINTS = 200; // polygonPath's limit
const DRAG_PX = 4; // a click wobbles; a drag goes further
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const svgPoints = (points: Point[]) => points.map((p) => `${p.x},${p.y}`).join(" ");

// A replaced render arrives with its shapes rescaled, and an added or removed shape changes the set to save: start again from them.
export function HotspotEditor(props: Props) {
  return <Editor key={editorKey(props.render, props.shapes)} {...props} />;
}

function Editor({ render, mode, shapes, save }: Props) {
  const dots = mode === "dots";
  const id = useId();
  const [stored, setItems] = useState<Item[]>(() => shapes.map((s) => ({ ...s, closed: s.points.length >= 3 })));
  // A rename arrives without a remount, so labels follow the props and unsaved edits stay.
  const labels = new Map(shapes.map((s) => [s.id, s.label]));
  const items = stored.map((s) => ({ ...s, label: labels.get(s.id) ?? s.label }));
  const [selected, setSelected] = useState(shapes[0]?.id);
  const [active, setActive] = useState<number | null>(null); // the point "Delete point" removes
  const [edits, setEdits] = useState({ made: 0, saved: 0 });
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const surface = useRef<SVGSVGElement>(null);
  const pointEls = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedEl = useRef<HTMLButtonElement>(null);
  const refocus = useRef<number | null>(null);
  const drag = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null);

  const shape = items.find((s) => s.id === selected);
  const dirty = edits.made !== edits.saved;
  const done = (s: Item) => (dots ? s.points.length === 1 : s.closed);
  const blocked = items.find((s) => (dots ? !done(s) : s.points.length > 0 && !s.closed));
  const closable = !dots && !!shape && !shape.closed && shape.points.length >= 3;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  // After Delete on a focused point, focus moves to the point that took its place, the one before, or the shape.
  useEffect(() => {
    const i = refocus.current;
    if (i === null) return;
    refocus.current = null;
    (pointEls.current[i] ?? pointEls.current[i - 1] ?? selectedEl.current)?.focus();
  });

  const change = (fn: (s: Item) => Item) => {
    setItems((all) => all.map((s) => (s.id === selected ? fn(s) : s)));
    setEdits((e) => ({ ...e, made: e.made + 1 }));
  };
  const at = (e: { clientX: number; clientY: number }) => toImagePoint({ x: e.clientX, y: e.clientY }, surface.current!.getBoundingClientRect(), render);
  const movePoint = (i: number, p: Point) => change((s) => ({ ...s, points: s.points.map((q, j) => (j === i ? p : q)) }));
  const removePoint = (i: number) => {
    // A closed outline left with fewer than 3 points opens again.
    change((s) => {
      const points = s.points.filter((_, j) => j !== i);
      return { ...s, points, closed: s.closed && points.length >= 3 };
    });
    setActive(null);
  };

  function onSurfaceClick(e: MouseEvent) {
    if (!shape) return;
    const p = at(e);
    if (dots) return change((s) => ({ ...s, points: [p] }));
    if (shape.closed || shape.points.length >= MAX_POINTS) return;
    change((s) => ({ ...s, points: [...s.points, p] }));
    setActive(shape.points.length);
  }

  function onPointMove(e: PointerEvent, i: number) {
    const d = drag.current;
    if (d?.i !== i) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_PX) return;
    d.moved = true;
    movePoint(i, at(e));
  }

  // A finished drag stops following the pointer but keeps `moved`, so the click that follows it is still ignored.
  function endDrag() {
    const d = drag.current;
    drag.current = d?.moved ? { ...d, i: -1 } : null;
  }

  function onPointClick(e: MouseEvent, i: number) {
    const d = drag.current;
    drag.current = null;
    if (e.detail && d?.moved) return; // the end of a drag; e.detail is 0 for Enter and Space
    if (i === 0 && closable) change((s) => ({ ...s, closed: true }));
  }

  async function onSave() {
    const made = edits.made;
    setSaveState("saving");
    const { ok } = await save(items.map(({ id, points }) => ({ id, points }))).catch(() => ({ ok: false }));
    setSaveState(ok ? "saved" : "failed");
    if (ok) setEdits((e) => ({ ...e, saved: made }));
  }

  const count = shape?.points.length ?? 0;
  const target = active !== null && active < count ? active : count - 1;
  const status = saveState === "saving" ? "Saving…" : dirty ? "Unsaved changes" : saveState === "saved" ? "Saved" : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 rounded-xs border border-line bg-ink">
        {/* The box has the image's own shape, so nothing is cropped and percentages land on its pixels. */}
        <div
          dir="ltr"
          className="relative mx-auto select-none"
          style={{ aspectRatio: `${render.width} / ${render.height}`, width: `min(100%, ${(75 * render.width) / render.height}svh)` }}
        >
          <Image src={render.src} alt="" fill sizes="(min-width: 1024px) 75vw, 100vw" className="object-contain" />
          <svg
            ref={surface}
            aria-hidden
            viewBox={`0 0 ${render.width} ${render.height}`}
            preserveAspectRatio="none"
            onClick={onSurfaceClick}
            className={`absolute inset-0 size-full ${dots || (shape && !shape.closed) ? "cursor-crosshair" : ""}`}
          >
            {!dots &&
              items.map((s) => {
                const Tag = s.closed ? "polygon" : "polyline";
                const on = s.id === selected;
                return (
                  <Tag
                    key={s.id}
                    points={svgPoints(s.points)}
                    vectorEffect="non-scaling-stroke"
                    className={on ? `stroke-accent stroke-2 ${s.closed ? "fill-accent/25" : "fill-none"}` : "fill-transparent stroke-text/60 stroke-1"}
                  />
                );
              })}
          </svg>
          {dots &&
            items.map(
              (s) =>
                s.id !== selected &&
                s.points.map((p, i) => <span key={`${s.id}-${i}`} aria-hidden style={{ left: pct(p.x, render.width), top: pct(p.y, render.height) }} className="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-text/60" />),
            )}
          {shape?.points.map((p, i) => (
            <button
              key={i}
              ref={(el) => {
                pointEls.current[i] = el;
              }}
              type="button"
              aria-label={dots ? `Dot of ${shape.label}` : `Point ${i + 1} of ${shape.label}`}
              style={{ left: pct(p.x, render.width), top: pct(p.y, render.height) }}
              className="absolute grid size-11 -translate-1/2 cursor-grab touch-none place-items-center rounded-full active:cursor-grabbing"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { i, x: e.clientX, y: e.clientY, moved: false };
              }}
              onPointerMove={(e) => onPointMove(e, i)}
              onPointerUp={endDrag}
              onLostPointerCapture={endDrag}
              onPointerCancel={() => {
                drag.current = null;
              }}
              onClick={(e) => onPointClick(e, i)}
              onFocus={() => setActive(i)}
              onKeyDown={(e) => {
                if (dots || (e.key !== "Delete" && e.key !== "Backspace")) return;
                e.preventDefault();
                refocus.current = i;
                removePoint(i);
              }}
            >
              <span aria-hidden className={`size-3 rounded-full border border-ink ${i === 0 && closable ? "bg-accent" : "bg-text"}`} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <ul aria-label={dots ? "Dots" : "Outlines"} className="border-b border-line">
          {items.map((s) => {
            const on = s.id === selected;
            return (
              <li key={s.id}>
                <button
                  ref={on ? selectedEl : undefined}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setSelected(s.id);
                    setActive(null);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between gap-3 border-t border-line px-3 text-start text-small transition-colors duration-150 ${on ? "bg-surface text-text" : "text-muted hover:text-text"}`}
                >
                  <span className="min-w-0 truncate">{s.label}</span>
                  <span className={`shrink-0 ${done(s) ? "text-text" : "text-muted"}`}>{done(s) ? "Drawn" : "Not drawn"}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {shape && (
          <p className="text-small text-muted">
            {dots
              ? `Click the image to place the dot of ${shape.label}. Drag the dot to move it.`
              : shape.closed
                ? `Drag a point to move it. Clear ${shape.label} to draw it again.`
                : `Click the image to add points to ${shape.label}. Click its first point to close the outline.`}
          </p>
        )}

        {!dots && shape && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!closable} onClick={() => change((s) => ({ ...s, closed: true }))} className={buttonClass("outline", "disabled:opacity-50")}>
              Close outline
            </button>
            <button type="button" disabled={!count} onClick={() => removePoint(target)} className={buttonClass("outline", "disabled:opacity-50")}>
              Delete point
            </button>
            <button type="button" disabled={!count} onClick={() => change((s) => ({ ...s, points: [], closed: false }))} className={buttonClass("outline", "disabled:opacity-50")}>
              Clear
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <button
            type="button"
            disabled={!!blocked || saveState === "saving"}
            aria-describedby={blocked ? `${id}-blocked` : undefined}
            onClick={onSave}
            className={buttonClass("primary", "disabled:opacity-50")}
          >
            Save
          </button>
          {blocked && (
            <p id={`${id}-blocked`} className="text-small text-text">
              {dots ? `Place the dot of ${blocked.label} before saving.` : `Close or clear ${blocked.label} before saving.`}
            </p>
          )}
          <p role="status" className="min-h-5 text-small text-muted">
            {status}
          </p>
          {saveState === "failed" && (
            <p role="alert" className="text-small text-text">
              Save failed. Try again.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
