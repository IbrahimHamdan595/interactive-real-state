"use client";

import "./globals.css";

// Catches the admin layout's own failure, so it owns <html> and <body>. No error, message or digest is shown.
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en" dir="ltr" className="h-full antialiased scheme-dark">
      <body className="flex min-h-full flex-col gap-4 px-4 pt-8 pb-12 lg:px-12">
        <h1 className="text-lead font-medium">Something went wrong</h1>
        <p className="text-small text-muted">Try again in a minute.</p>
        <button type="button" onClick={() => retry()} className="min-h-11 self-start rounded-xs border border-text px-4 text-small text-text hover:bg-surface">
        Try again
      </button>
      </body>
    </html>
  );
}
