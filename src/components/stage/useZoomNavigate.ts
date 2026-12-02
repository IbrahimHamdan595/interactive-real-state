"use client";

import { startTransition, use, useRef, type MouseEvent } from "react";
import { getImageProps } from "next/image";
import { animate, useReducedMotion } from "motion/react";
import { useRouter } from "@/i18n/navigation";
import type { Render } from "@/data/types";
import type { BBox } from "@/lib/geometry";
import { settle, transitionPlan, zoomTransform } from "@/lib/zoom";
import { StageContext } from "./Stage";

// The residence cutaway's `sizes`, so a preload fetches the same candidate the page will use.
export const CUTAWAY_SIZES = "(min-width: 1024px) 60vw, 100vw";
const SPINNER_MS = 300;

// Lets a link run `go` on a plain click; modified clicks (new tab, download) keep the browser's behaviour,
// and the real href still works with the keyboard and without JavaScript.
export function takeOverClick(e: MouseEvent, run: () => void) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  run();
}

// Level changes: zoom the stage toward the tapped region while the next still decodes, then navigate.
// The route change is a transition, so the <ViewTransition> pairs cross-fade (CSS in globals.css).
export function useZoomNavigate() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { stageRef } = use(StageContext);
  const busy = useRef(false);
  const decodes = useRef(new Map<string, Promise<void>>());

  // Starts loading and decoding the next still once per href, with the srcset and sizes the page will use.
  const load = (href: string, next: Render, sizes = "100vw") => {
    let p = decodes.current.get(href);
    if (!p) {
      const { props } = getImageProps({ src: next.src, alt: "", fill: true, sizes });
      const img = new Image();
      img.sizes = props.sizes ?? sizes;
      img.srcset = props.srcSet ?? "";
      img.src = props.src;
      // A failed decode is forgotten so the next attempt retries; `settle` keeps it from blocking navigation.
      p = img.decode().catch((e) => {
        decodes.current.delete(href);
        throw e;
      });
      decodes.current.set(href, p);
    }
    return p;
  };

  const intent = (href: string, next: Render, sizes?: string) => {
    router.prefetch(href);
    load(href, next, sizes).catch(() => {});
  };

  const go = async (href: string, region: BBox | null, next: Render | null, sizes?: string) => {
    if (busy.current) return; // a second tap mid-transition would push the route twice
    busy.current = true;
    try {
      const stage = stageRef.current;
      // The visitor navigated away during the wait (Back, another link): their navigation wins.
      const left = () => !!stage && !stage.el.isConnected;
      const decoded = next && load(href, next, sizes); // already running if intent saw a hover or pointer-down
      decoded?.catch(() => {}); // handled by settle below; this only marks it handled during the zoom
      const { zoomMs, ease } = transitionPlan(!!reduce);
      if (region && stage && zoomMs) {
        const box = { width: stage.el.offsetWidth, height: stage.el.offsetHeight };
        await animate(stage.el.querySelectorAll("[data-zoom]"), zoomTransform(region, stage.render, box), { duration: zoomMs / 1000, ease });
      }
      if (left()) return;
      // The zoom already covers the decode; only a wait beyond it earns the spinner.
      await settle(decoded ?? Promise.resolve(), SPINNER_MS, () => stage?.setBusy(true));
      if (left()) return;
      stage?.setBusy(false);
      startTransition(() => router.push(href));
    } finally {
      busy.current = false;
    }
  };

  return { intent, go };
}
