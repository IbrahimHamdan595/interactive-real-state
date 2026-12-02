export function LogoPlaceholder({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="display flex size-7 shrink-0 items-center justify-center border border-text text-[14px]" aria-hidden>
        {initials}
      </span>
      <span className="label truncate">{name}</span>
    </span>
  );
}
