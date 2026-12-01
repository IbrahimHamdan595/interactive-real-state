import "./globals.css";

// Unknown locales (e.g. /fr) land here, outside any locale layout.
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col items-center justify-center">
        <h1>Page not found</h1>
      </body>
    </html>
  );
}
