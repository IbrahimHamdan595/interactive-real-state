import { describe, expect, it } from "vitest";
import { whatsappHref } from "@/lib/whatsapp";

describe("whatsappHref", () => {
  it("builds a wa.me link with digits only", () =>
    expect(whatsappHref("+961 70 000 000", "Hi A7A")).toBe("https://wa.me/96170000000?text=Hi%20A7A"));
  it("encodes Arabic text", () =>
    expect(whatsappHref("0000000000", "مرحبًا")).toBe(`https://wa.me/0000000000?text=${encodeURIComponent("مرحبًا")}`));
});
