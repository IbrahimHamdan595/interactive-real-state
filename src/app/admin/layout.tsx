import { AdminNav } from "@/components/admin/AdminNav";
import { LogoPlaceholder } from "@/components/shell/LogoPlaceholder";
import { getProject } from "@/data";
import { fontVariables } from "../fonts";
import { adminStaff } from "./guard";
import { ADMIN_NAV } from "./nav";
import "../globals.css";

// English only, outside [locale]. A visitor without a staff role gets the root 404 before any admin HTML or data.
// No `metadata` export: Next emits a layout's static metadata even on the 404 the layout throws.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const staff = await adminStaff();
  const project = await getProject();
  return (
    <html lang="en" dir="ltr" className={`h-full antialiased scheme-dark ${fontVariables}`}>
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
        <AdminNav items={ADMIN_NAV.filter((i) => i.roles.includes(staff.role))} />
        {children}
      </body>
    </html>
  );
}
