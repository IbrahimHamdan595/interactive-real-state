import Link from "next/link";
import { notFound } from "next/navigation";
import { BuildingForm } from "@/components/admin/BuildingForm";
import { FloorList } from "@/components/admin/FloorList";
import { HotspotEditor } from "@/components/admin/HotspotEditor";
import { ImageSlot } from "@/components/admin/ImageSlot";
import { Ltr } from "@/components/ui/Ltr";
import { getCatalog } from "@/data";
import { pathToPoints } from "@/lib/geometry";
import { requireRole } from "../../guard";
import { saveFloorOutlines, setImage } from "../../content-actions";

export default async function BuildingPage({ params }: PageProps<"/admin/buildings/[building]">) {
  await requireRole(["owner", "editor"]); // before any read
  const { building: slug } = await params;
  const b = (await getCatalog()).buildings.find((x) => x.slug === slug);
  if (!b) notFound();
  const floors = [...b.floors].sort((x, y) => y.number - x.number);
  const types = (await getCatalog()).unitTypes.filter((t) => t.building === b.slug);
  const shapes = floors.map((f) => ({ id: String(f.number), label: `Floor ${f.number}`, points: pathToPoints(f.d) }));
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>{`${b.name.en} · Admin`}</title>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Link href="/admin/buildings" className="inline-flex min-h-11 items-center text-small text-muted underline underline-offset-4">
            All buildings
          </Link>
          <h1 className="text-lead font-medium">{b.name.en}</h1>
        </div>
        <Link href={`/en/b/${b.slug}`} className="inline-flex min-h-11 items-center text-small underline underline-offset-4">
          View on the site <Ltr>{`/en/b/${b.slug}`}</Ltr>
        </Link>
      </div>
      <BuildingForm slug={b.slug} name={b.name} sortOrder={b.sortOrder} published={b.published} />
      <ImageSlot label="Tower render" render={b.tower} assign={setImage.bind(null, { kind: "tower", building: b.slug })} />
      <section aria-labelledby="types-h" className="flex flex-col gap-3">
        <h2 id="types-h" className="text-body font-medium">
          Unit types
        </h2>
        <ul className="flex flex-col">
          {types.map((t) => (
            <li key={t.slug} className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 border-b border-line">
              <span className="flex flex-wrap items-center gap-x-4">
                <span className="text-body font-medium">{t.name.en}</span>
                <span className="text-small text-muted">
                  <Ltr>{t.bedrooms}</Ltr> bedrooms · <Ltr>{t.rooms.length}</Ltr> rooms
                </span>
              </span>
              <Link href={`/admin/buildings/${b.slug}/types/${t.slug}`} aria-label={`Edit ${t.name.en}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                Edit
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <FloorList slug={b.slug} floors={floors.map((f) => ({ number: f.number, drawn: f.d !== "" }))} />
      {b.tower && (
        <section aria-labelledby="outlines-h" className="flex flex-col gap-3">
          <h2 id="outlines-h" className="text-body font-medium">
            Floor outlines
          </h2>
          <HotspotEditor render={b.tower} mode="polygons" shapes={shapes} save={saveFloorOutlines.bind(null, b.slug)} />
        </section>
      )}
    </main>
  );
}
