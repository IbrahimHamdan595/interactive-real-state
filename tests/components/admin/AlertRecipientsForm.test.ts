import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AlertRecipientsForm } from "@/components/admin/AlertRecipientsForm";

vi.mock("@/app/admin/alerts-actions", () => ({ saveAlertRecipients: async () => null }));

it("keeps a form action, so a pre-hydration submit never becomes a GET with recipients in the URL", () => {
  const html = renderToStaticMarkup(createElement(AlertRecipientsForm, { initial: { emails: ["a@x.co"], whatsappNumbers: [] } }));
  const form = html.match(/<form[^>]*>/)![0];
  expect(form).toContain("action=");
});
