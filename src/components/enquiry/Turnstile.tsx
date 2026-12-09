"use client";

import Script from "next/script";
import { useLocale } from "next-intl";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: { render(el: HTMLElement, options: Record<string, unknown>): string; remove(id: string): void };
  }
}

// Cloudflare's bot check. Its hidden cf-turnstile-response input carries the token in the form; remount it for a fresh token.
// It never blocks the form: when it cannot finish, the visit request goes out without a token and the server marks it unverified.
export function Turnstile() {
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  // onReady only flips this: Script skips onReady on a Strict Mode re-run, so the render and its cleanup live in one effect.
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  // Hides Cloudflare's "Verification failed" panel; a later successful retry shows the box again.
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sitekey = document.querySelector<HTMLMetaElement>('meta[name="turnstile-site-key"]')?.content;
    const api = window.turnstile;
    // Without a site key, or after a failed script load (cached as settled, so later mounts get here without the API), nothing renders and the form goes out unverified.
    if (!sitekey || !ready || !box.current || !api) return;
    const id = api.render(box.current, {
      sitekey,
      action: "lead",
      theme: "dark",
      language: locale,
      appearance: "interaction-only",
      size: "flexible",
      callback: () => setFailed(false),
      "error-callback": () => setFailed(true),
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
      <div ref={box} hidden={failed} className={shown ? undefined : "-mt-6"} />
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onLoad={() => setReady(true)} onReady={() => setReady(true)} onError={() => setFailed(true)} />
    </>
  );
}
