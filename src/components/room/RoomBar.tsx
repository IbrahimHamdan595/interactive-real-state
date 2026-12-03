"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { Render } from "@/data/types";
import { Link } from "@/i18n/navigation";
import { stepForEvent } from "@/lib/rooms";
import {
  takeOverClick,
  useZoomNavigate,
} from "@/components/stage/useZoomNavigate";
import { ActionPair } from "@/components/ui/ActionPair";
import { Ltr } from "@/components/ui/Ltr";

type Step = { href: string; image: Render };

// The room's controls, pinned over the bottom scrim. Previous and next wait for the next still to decode
// (go), then the route change fades through ink.
export function RoomBar({
  name,
  index,
  total,
  prev,
  next,
  whatsappNumber,
  whatsappText,
  summary,
  unitCode,
}: {
  name: string;
  index: number;
  total: number;
  prev: Step;
  next: Step;
  whatsappNumber: string;
  whatsappText: string;
  summary: string;
  unitCode?: string;
}) {
  const t = useTranslations();
  const { intent, go } = useZoomNavigate();

  const step = (to: Step) => {
    document.documentElement.setAttribute("data-room-step", "");
    go(to.href, null, to.image);
  };

  // One listener for the bar's life; it reads the latest neighbours and `go` through a ref.
  const latest = useRef({ prev, next, step });
  useEffect(() => {
    latest.current = { prev, next, step };
  });
  // Room to room the bar must not cross-fade (globals.css, data-room-step); the flag is set before each step
  // and cleared once the change has settled. From the residence the bar still fades in with the interface.
  useEffect(() => {
    const id = setTimeout(
      () => document.documentElement.removeAttribute("data-room-step"),
      700,
    );
    return () => clearTimeout(id);
  }, [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      const blocked =
        !!el?.closest(
          "input, textarea, select, [contenteditable], [role=dialog], dialog",
        ) || !!document.querySelector("dialog[open]");
      const dir = stepForEvent(
        e,
        document.documentElement.dir === "rtl" ? "rtl" : "ltr",
        blocked,
      );
      if (!dir) return;
      const { prev, next, step } = latest.current;
      const to = dir > 0 ? next : prev;
      e.preventDefault();
      step(to);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const arrow = (to: Step, label: string, d: string) => (
    <Link
      href={to.href}
      aria-label={label}
      onPointerEnter={() => intent(to.href, to.image)}
      onPointerDown={() => intent(to.href, to.image)}
      onClick={(e) => takeOverClick(e, () => step(to))}
      className="grid size-11 place-items-center rounded-xs border border-muted text-text transition-colors duration-150 hover:border-text"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden
        className="rtl:-scale-x-100"
      >
        <path d={d} />
      </svg>
    </Link>
  );

  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col gap-4 px-4 pb-4 lg:flex-row lg:items-center lg:gap-12 lg:px-12 lg:pb-12">
      <div className="flex items-center gap-4">
        <h1 className="display me-auto text-display-md lg:me-0">{name}</h1>
        <span className="label text-muted">
          <Ltr>{t("room_counter", { current: index + 1, total })}</Ltr>
        </span>
        <div className="flex gap-2 max-lg:ms-auto">
          {arrow(prev, t("room_prev"), "M10 3L5 8l5 5")}
          {arrow(next, t("room_next"), "M6 3l5 5-5 5")}
        </div>
      </div>
      <div className="lg:ms-auto lg:w-96">
        <ActionPair
          whatsappNumber={whatsappNumber}
          whatsappText={whatsappText}
          whatsappLabel={t("whatsapp_ask_price")}
          enquiry={{ unitCode, summary }}
        />
      </div>
    </div>
  );
}
