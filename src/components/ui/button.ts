// A label that wraps (the residence's "Ask for the price on WhatsApp" at 360 px) stays centred and balanced.
const base =
  "inline-flex min-h-12 items-center justify-center rounded-xs px-6 text-center text-small font-medium text-balance transition-colors duration-150";

const variants = {
  primary: "bg-accent text-ink active:brightness-92",
  outline: "border border-muted text-text hover:border-text",
  "outline-accent": "border border-accent text-text hover:border-text",
} as const;

export function buttonClass(variant: keyof typeof variants, extra = "") {
  return `${base} ${variants[variant]} ${extra}`.trim();
}
