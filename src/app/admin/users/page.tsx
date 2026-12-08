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
      <ul className="flex max-w-4xl flex-col">
        {staff.map((s) => (
          <StaffRow key={s.email} email={s.email} role={s.role} isSelf={s.email === me.email} />
        ))}
      </ul>
      <div className="max-w-4xl">
        <AddStaffForm />
      </div>
    </main>
  );
}
