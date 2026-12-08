"use client";

// No error, message or digest is shown: the cause is almost always an unreachable database, and details stay in the server log.
export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-8 pb-12 lg:px-12">
      <h1 className="text-lead font-medium">This page didn&apos;t load</h1>
      <p className="text-small text-muted">The database may be unreachable. Try again in a minute.</p>
      <button type="button" onClick={() => retry()} className="min-h-11 self-start rounded-xs border border-text px-4 text-small text-text hover:bg-surface">
        Try again
      </button>
    </main>
  );
}
