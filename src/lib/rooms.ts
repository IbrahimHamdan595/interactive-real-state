// Neighbours of a room in its residence's order; wraps at both ends.
export function adjacentRooms<T extends { slug: string }>(rooms: T[], slug: string) {
  const index = rooms.findIndex((r) => r.slug === slug);
  if (index < 0) throw new Error(`Unknown room: ${slug}`);
  const total = rooms.length;
  return { prev: rooms[(index - 1 + total) % total], next: rooms[(index + 1) % total], index, total };
}

// ArrowRight is "forward" in a left-to-right page and "back" in a right-to-left one.
export function stepForKey(key: string, dir: "ltr" | "rtl"): -1 | 0 | 1 {
  if (key !== "ArrowRight" && key !== "ArrowLeft") return 0;
  const right = key === "ArrowRight";
  return right === (dir === "ltr") ? 1 : -1;
}
