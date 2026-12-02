"use client";

import { startTransition, use, useRef } from "react";
import { preload } from "react-dom";
import { getImageProps } from "next/image";
import { animate, useReducedMotion } from "motion/react";
import { useRouter } from "@/i18n/navigation";
import type { Render } from "@/data/types";
import type { BBox } from "@/lib/geometry";
import { transitionPlan, zoomTransform } from "@/lib/zoom";
import { StageContext } from "./Stage";

// The residence cutaway's `sizes`, so a preload fetches the same candidate the page will use.
export const CUTAWAY_SIZES = "(min-width: 1024px) 60vw, 100vw";

// Level changes: zoom the stage toward the tapped region, then navigate. The route change is a transition,
// so the <ViewTransition name="stage"> pair cross-fades the stills (CSS in globals.css).
export function useZoomNavigate() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const { stageRef } = use(StageContext);
  const zooming = useRef(false);

  const intent = (href: string, next: Render, sizes = "100vw") => {
    router.prefetch(href);
    const { props } = getImageProps({ src: next.src, alt: "", fill: true, sizes });
    preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes });
  };

  const go = async (href: string, region: BBox | null) => {
    const stage = stageRef.current;
    const { zoomMs, ease } = transitionPlan(!!reduce);
    if (region && stage && zoomMs) {
      if (zooming.current) return; // a second tap mid-zoom would push the route twice
      zooming.current = true;
      const box = { width: stage.el.offsetWidth, height: stage.el.offsetHeight };
      await animate(stage.el.querySelectorAll("[data-zoom]"), zoomTransform(region, stage.render, box), { duration: zoomMs / 1000, ease });
      zooming.current = false;
    }
    startTransition(() => router.push(href));
  };

  return { intent, go };
}
