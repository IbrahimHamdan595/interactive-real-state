import type { ReactNode } from "react";

// Numbers, unit codes, dates and phone numbers never mirror.
export function Ltr({ children }: { children: ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}
