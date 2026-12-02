const base =
  "inline-flex min-h-12 items-center justify-center rounded-xs px-6 text-small font-medium transition-colors duration-150";

const variants = {
  primary: "bg-accent text-ink active:brightness-92",
  outline: "border border-muted text-text hover:border-text",
  "outline-accent": "border border-accent text-text hover:border-text",
} as const;

export function buttonClass(variant: keyof typeof variants, extra = "") {
  return `${base} ${variants[variant]} ${extra}`.trim();
}
