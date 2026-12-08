import Link from "next/link";
import { Ltr } from "@/components/ui/Ltr";
import { getCatalog } from "@/data";
import { requireRole } from "../guard";

const th = "label border-b border-muted py-3 pe-4 text-start font-medium text-muted";

export default async function BuildingsPage() {
  await requireRole(["owner", "editor"]); // before any read
  const buildings = [...(await getCatalog()).buildings].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>Buildings · Admin</title>
      <h1 className="text-lead font-medium">Buildings</h1>
      <table className="w-full border-collapse text-small">
        <caption className="sr-only">Buildings and how much of each is ready</caption>
        <thead>
          <tr>
            <th scope="col" className={th}>Name</th>
            <th scope="col" className={`${th} max-sm:hidden`}>Slug</th>
            <th scope="col" className={th}>Status</th>
            <th scope="col" className={`${th} max-sm:hidden`}>Floors drawn</th>
            <th scope="col" className={th}><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          {buildings.map((b) => (
            <tr key={b.slug} className="border-b border-line">
              <th scope="row" className="py-2 pe-4 text-start text-body font-medium">{b.name.en}</th>
              <td className="pe-4 max-sm:hidden"><Ltr>{b.slug}</Ltr></td>
              <td className="pe-4">{b.published ? "Published" : "Unpublished"}</td>
              <td className="pe-4 tabular-nums max-sm:hidden">
                <Ltr>{`${b.floors.filter((f) => f.d).length} of ${b.floors.length}`}</Ltr>
              </td>
              <td className="py-1">
                <Link href={`/admin/buildings/${b.slug}`} aria-label={`Edit ${b.name.en}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                  Edit
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
