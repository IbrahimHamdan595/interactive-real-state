import { expect, it } from "vitest";
import { parseStatusUpdate } from "@/lib/admin";

const known = new Set(["A7A", "B3B"]);
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
it("accepts a known code and status", () => expect(parseStatusUpdate(fd({ code: "A7A", status: "reserved" }), known)).toEqual({ ok: true, code: "A7A", status: "reserved" }));
it("rejects an unknown code", () => expect(parseStatusUpdate(fd({ code: "Z9Z", status: "sold" }), known)).toEqual({ ok: false }));
it("rejects an unknown status", () => expect(parseStatusUpdate(fd({ code: "A7A", status: "free" }), known)).toEqual({ ok: false }));
it("rejects a missing field", () => expect(parseStatusUpdate(fd({ code: "A7A" }), known)).toEqual({ ok: false }));
