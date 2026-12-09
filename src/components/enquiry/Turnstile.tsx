"use client";

import Script from "next/script";
import { useLocale } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: { render(el: HTMLElement, options: Record<string, unknown>): string; remove(id: string): void };
  }
}

// Cloudflare's bot check. Its hidden cf-turnstile-response input carries the token in the form; remount it for a fresh token.
export function Turnstile({ onToken, onError }: { onToken: (token: string | null) => void; onError: () => void }) {
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  // onReady only flips this: Script skips onReady on a Strict Mode re-run, so the render and its cleanup live in one effect.
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const token = useEffectEvent(onToken);
  const fail = useEffectEvent(onError);

  useEffect(() => {
    const sitekey = document.querySelector<HTMLMetaElement>('meta[name="turnstile-site-key"]')?.content;
    if (!sitekey) {
      fail();
      return;
    }
    const api = window.turnstile;
    if (!ready || !box.current) return;
    // A failed load is cached as settled, so later mounts reach here without the API.
    if (!api) {
      fail();
      return;
    }
    const id = api.render(box.current, {
      sitekey,
      action: "lead",
      theme: "dark",
      language: locale,
      appearance: "interaction-only",
      size: "flexible",
      callback: (t: string) => token(t),
      "expired-callback": () => token(null),
      "error-callback": () => fail(),
    });
    return () => api.remove(id);
  }, [ready, locale]);

  // The challenge lives in a closed shadow root, so only its height says whether Cloudflare is showing it.
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setShown(entry.contentRect.height > 0));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {/* While invisible the widget is still a flex item, so this cancels the form's gap-6 above it. */}
      <div ref={box} className={shown ? undefined : "-mt-6"} />
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onLoad={() => setReady(true)} onReady={() => setReady(true)} onError={onError} />
    </>
  );
}
