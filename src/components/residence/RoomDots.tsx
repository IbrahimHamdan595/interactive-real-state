"use client";

import { createContext, use, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Link } from "@/i18n/navigation";
import { takeOverClick, useZoomNavigate } from "@/components/stage/useZoomNavigate";
import type { L10n, Render, UnitType } from "@/data/types";

// x and y are the dot's position as percentages of the cutaway's pixel size.
type RoomLink = { slug: string; name: string; href: string; image: Render; x: number; y: number };

// `unit` is a code already matched to this residence (unitForResidence); anything else is dropped.
export const roomLinks = (building: string, type: UnitType, locale: keyof L10n, unit?: string): RoomLink[] =>
  type.rooms.map((r) => ({
    slug: r.slug,
    name: r.name[locale],
    image: r.image,
    href: `/b/${building}/residence/${type.slug}/${r.slug}${unit ? `?unit=${unit}` : ""}`,
    x: (r.dotX / type.cutaway.width) * 100,
    y: (r.dotY / type.cutaway.height) * 100,
  }));

// The room under the pointer or focus, shared by the dots on the cutaway and the rows in the card.
const Highlight = createContext<{ active: string | null; set: Dispatch<SetStateAction<string | null>> }>({ active: null, set: () => {} });

export function RoomHighlight({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  return <Highlight value={{ active, set: setActive }}>{children}</Highlight>;
}

function useHighlight(slug: string) {
  const { active, set } = use(Highlight);
  const on = () => set(slug);
  const off = () => set((a) => (a === slug ? null : a));
  return { active: active === slug, handlers: { onPointerEnter: on, onPointerLeave: off, onFocus: on, onBlur: off } };
}

// Sits in the cutaway's pixel space: the parent box has the image's aspect ratio and dir="ltr",
// so left/top percentages land on the same pixels in both languages.
export function RoomDots({ rooms }: { rooms: RoomLink[] }) {
  return (
    <div className="absolute inset-0">
      {rooms.map((r) => (
        <Dot key={r.slug} room={r} />
      ))}
    </div>
  );
}

function Dot({ room }: { room: RoomLink }) {
  const { active, handlers } = useHighlight(room.slug);
  const { intent, go } = useZoomNavigate();
  return (
    <Link
      href={room.href}
      aria-label={room.name}
      {...handlers}
      onPointerDown={() => intent(room.href, room.image)}
      onClick={(e) => takeOverClick(e, () => go(room.href, null, room.image))}
      // --zoom comes from PinchPanStage: the dot keeps its size while the cutaway scales.
      style={{ left: `${room.x}%`, top: `${room.y}%`, scale: "calc(1 / var(--zoom, 1))" }}
      className="absolute grid size-11 -translate-1/2 place-items-center rounded-full"
    >
      <span aria-hidden className="absolute size-3 animate-dot-pulse rounded-full bg-text opacity-60 motion-reduce:hidden" />
      <span aria-hidden className="relative size-3 rounded-full border border-ink bg-text" />
      <span
        aria-hidden
        className={`pointer-events-none absolute start-full top-1/2 -translate-y-1/2 rounded-xs border border-line bg-surface px-2 py-1 text-small whitespace-nowrap text-text transition-opacity duration-150 ${active ? "opacity-100" : "opacity-0"}`}
      >
        {room.name}
      </span>
    </Link>
  );
}

export function RoomList({ rooms }: { rooms: RoomLink[] }) {
  return (
    <ul>
      {rooms.map((r) => (
        <Row key={r.slug} room={r} />
      ))}
    </ul>
  );
}

function Row({ room }: { room: RoomLink }) {
  const { active, handlers } = useHighlight(room.slug);
  const { intent, go } = useZoomNavigate();
  return (
    <li>
      <Link
        href={room.href}
        {...handlers}
        onPointerDown={() => intent(room.href, room.image)}
        onClick={(e) => takeOverClick(e, () => go(room.href, null, room.image))}
        className={`flex min-h-14 items-center gap-4 border-t border-line transition-colors duration-150 ${active ? "text-text" : "text-muted"}`}
      >
        {room.name}
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden className="ms-auto shrink-0 rtl:-scale-x-100">
          <path d="M6 3l5 5-5 5" />
        </svg>
      </Link>
    </li>
  );
}
