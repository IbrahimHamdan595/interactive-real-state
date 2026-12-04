import { Ltr } from "@/components/ui/Ltr";
import type { UnitRow } from "@/data/types";
import { StatusCell } from "./StatusCell";

// Phones keep Code and Status: the code already names the building and floor (A7A), and the filter covers building.
const cols = [
  { name: "Code", cls: "" },
  { name: "Building", cls: "max-sm:hidden" },
  { name: "Floor", cls: "max-sm:hidden" },
  { name: "Layout", cls: "max-sm:hidden" },
  { name: "Status", cls: "" },
];

export function UnitsTable({ rows }: { rows: UnitRow[] }) {
  return (
    <table className="w-full border-collapse text-small">
      <caption className="sr-only">Units and their status</caption>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.name} scope="col" className={`label border-b border-muted py-3 pe-4 text-start font-medium text-muted ${c.cls}`}>
              {c.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((u) => (
          <tr key={u.code} className="border-b border-line">
            <th scope="row" className="pe-4 text-start text-body font-medium">
              <Ltr>{u.code}</Ltr>
            </th>
            <td className="pe-4 max-sm:hidden">{u.buildingName.en}</td>
            <td className="pe-4 tabular-nums max-sm:hidden">
              <Ltr>{u.floor}</Ltr>
            </td>
            <td className="pe-4 max-sm:hidden">{u.typeName.en}</td>
            <td className="py-2">
              <StatusCell code={u.code} status={u.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
