import { cache } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth";

// Layout and page both call this: a layout doesn't stop its page rendering (Next's authentication guide, "Layouts and auth checks"),
// and a soft navigation re-renders the page alone. cache() keeps it to one users lookup per request.
export const adminStaff = cache(() => requireStaff(["owner", "sales", "editor"]).catch(() => notFound()));
