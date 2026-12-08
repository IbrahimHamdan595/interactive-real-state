import { AddStaffForm } from "@/components/admin/AddStaffForm";
import { StaffRow } from "@/components/admin/StaffRow";
import { listStaff } from "@/server/staff";
import { requireRole } from "../guard";

export default async function UsersPage() {
  const me = await requireRole(["owner"]); // before any read
  const staff = await listStaff();
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>Users · Admin</title>
      <h1 className="text-lead font-medium">Users</h1>
      <table className="w-full max-w-4xl border-collapse text-small">
        <caption className="sr-only">Staff and their roles</caption>
        <thead>
          <tr>
            {["Email", "Role", "Access"].map((c) => (
              <th key={c} scope="col" className="label border-b border-muted py-3 pe-4 text-start font-medium text-muted">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {staff.map((s) => (
            <StaffRow key={s.email} email={s.email} role={s.role} isSelf={s.email === me.email} />
          ))}
        </tbody>
      </table>
      <div className="max-w-4xl">
        <AddStaffForm />
      </div>
    </main>
  );
}
