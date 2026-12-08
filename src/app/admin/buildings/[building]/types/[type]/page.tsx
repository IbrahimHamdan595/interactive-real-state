import Link from "next/link";
import { notFound } from "next/navigation";
import { AddRoomForm } from "@/components/admin/AddRoomForm";
import { HotspotEditor } from "@/components/admin/HotspotEditor";
import { ImageSlot } from "@/components/admin/ImageSlot";
import { RoomList } from "@/components/admin/RoomList";
import { UnitTypeForm } from "@/components/admin/UnitTypeForm";
import { getCatalog } from "@/data";
import { requireRole } from "../../../../guard";
import { saveRoomDots, setImage } from "../../../../content-actions";

export default async function UnitTypePage({ params }: PageProps<"/admin/buildings/[building]/types/[type]">) {
  await requireRole(["owner", "editor"]); // before any read
  const { building, type } = await params;
  const catalog = await getCatalog();
  const b = catalog.buildings.find((x) => x.slug === building);
  const t = catalog.unitTypes.find((x) => x.building === building && x.slug === type);
  if (!b || !t) notFound();
  const shapes = t.rooms.map((r) => ({ id: r.slug, label: r.name.en, points: [{ x: r.dotX, y: r.dotY }] }));
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>{`${t.name.en} · Admin`}</title>
      <div className="flex flex-col gap-1">
        <Link href={`/admin/buildings/${b.slug}`} className="inline-flex min-h-11 items-center text-small text-muted underline underline-offset-4">
          {b.name.en}
        </Link>
        <h1 className="text-lead font-medium">{t.name.en}</h1>
      </div>
      <UnitTypeForm building={b.slug} type={t.slug} details={{ name: t.name, description: t.description, bedrooms: t.bedrooms, baths: t.baths, areaSqm: t.areaSqm }} />
      <ImageSlot label="Cutaway render" render={t.cutaway} assign={setImage.bind(null, { kind: "cutaway", building: b.slug, type: t.slug })} />
      <RoomList building={b.slug} type={t.slug} rooms={t.rooms.map((r) => ({ slug: r.slug, name: r.name, image: r.image }))} />
      <AddRoomForm building={b.slug} type={t.slug} />
      <section aria-labelledby="dots-h" className="flex flex-col gap-3">
        <h2 id="dots-h" className="text-body font-medium">
          Room dots
        </h2>
        <HotspotEditor render={t.cutaway} mode="dots" shapes={shapes} save={saveRoomDots.bind(null, b.slug, t.slug)} />
      </section>
    </main>
  );
}
