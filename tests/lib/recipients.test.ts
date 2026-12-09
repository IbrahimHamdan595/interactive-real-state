import { expect, it } from "vitest";
import { MAX_RECIPIENTS, parseRecipients } from "@/lib/recipients";

it("splits on lines and commas, trims, lowercases and dedupes emails", () => {
  expect(parseRecipients("A@X.co, b@y.co\n\na@x.co", "")).toEqual({ ok: true, value: { emails: ["a@x.co", "b@y.co"], whatsappNumbers: [] } });
});
it("rejects a bad email, an invisible character and more than 10", () => {
  expect(parseRecipients("bad", "")).toEqual({ ok: false, field: "emails" });
  expect(parseRecipients("a​@x.co", "")).toEqual({ ok: false, field: "emails" });
  const eleven = Array.from({ length: MAX_RECIPIENTS + 1 }, (_, i) => `u${i}@x.co`).join("\n");
  expect(parseRecipients(eleven, "")).toEqual({ ok: false, field: "emails" });
  expect(parseRecipients(`${"a".repeat(250)}@x.co`, "")).toEqual({ ok: false, field: "emails" });
});
it("normalises numbers and rejects local formats", () => {
  expect(parseRecipients("", "+961 3 123 456")).toEqual({ ok: true, value: { emails: [], whatsappNumbers: ["+9613123456"] } });
  expect(parseRecipients("", "+961-3-123-456, +9613123456").ok && true).toBe(true);
  expect(parseRecipients("", "03123456")).toEqual({ ok: false, field: "numbers" });
  const eleven = Array.from({ length: 11 }, (_, i) => `+96131234${String(i).padStart(2, "0")}`).join("\n");
  expect(parseRecipients("", eleven)).toEqual({ ok: false, field: "numbers" });
});
it("accepts empty lists", () => {
  expect(parseRecipients("", "")).toEqual({ ok: true, value: { emails: [], whatsappNumbers: [] } });
});
