// shortcut: placeholder until the developer gives the real number; the error page can't read the catalog, so this must equal project.whatsappNumber.
export const WHATSAPP_NUMBER = "0000000000";

export function whatsappHref(number: string, text: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
