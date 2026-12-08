import type { L10n } from "@/data/types";

export const TEXT_MAX = { name: 80, description: 600 };

export function l10nField(form: FormData, base: string, max: number): L10n | null {
  const en = String(form.get(`${base}_en`) ?? "").trim();
  const ar = String(form.get(`${base}_ar`) ?? "").trim();
  return en && ar && en.length <= max && ar.length <= max ? { en, ar } : null;
}

export function intField(form: FormData, name: string, min: number, max: number): number | null {
  const v = String(form.get(name) ?? "").trim();
  if (!/^-?\d+$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

export const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40).replace(/-+$/, "");
