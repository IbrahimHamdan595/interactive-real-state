import { Cormorant_Garamond, Inter, IBM_Plex_Sans_Arabic } from "next/font/google";
import { LogoPlaceholder } from "@/components/shell/LogoPlaceholder";
import { getProject } from "@/data";
import { adminStaff } from "./guard";
import "../globals.css";

const display = Cormorant_Garamond({ weight: "500", subsets: ["latin"], display: "swap", variable: "--font-cormorant" });
const ui = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
// The --font-ui and --font-display stacks name this variable, so they are invalid without it (Plan 4 also edits Arabic text here).
const arabic = IBM_Plex_Sans_Arabic({ weight: ["400", "500", "600"], subsets: ["arabic"], display: "swap", variable: "--font-plex-arabic" });

// English only, outside [locale]. A visitor without a staff role gets the root 404 before any admin HTML or data.
// No `metadata` export: Next emits a layout's static metadata even on the 404 the layout throws.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const staff = await adminStaff();
  const project = await getProject();
  return (
    <html lang="en" dir="ltr" className={`h-full antialiased scheme-dark ${display.variable} ${ui.variable} ${arabic.variable}`}>
      <body className="flex min-h-full flex-col">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-4 py-3 lg:px-12">
          <div className="flex min-w-0 items-center gap-3">
            <LogoPlaceholder name={project.name} />
            <span className="label shrink-0 border-s border-line ps-3 text-muted">Admin</span>
          </div>
          <p className="min-w-0 truncate text-small text-muted">
            {staff.email} · {staff.role}
          </p>
        </header>
        {children}
      </body>
    </html>
  );
}
