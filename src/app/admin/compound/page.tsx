import { AlertRecipientsForm } from "@/components/admin/AlertRecipientsForm";
import { HotspotEditor } from "@/components/admin/HotspotEditor";
import { ImageSlot } from "@/components/admin/ImageSlot";
import { getCatalog } from "@/data";
import { listBuildingsIn } from "@/data/catalog";
import { pathToPoints } from "@/lib/geometry";
import { withDb } from "@/server/db";
import { readRecipients } from "@/server/recipients";
import { requireRole } from "../guard";
import { saveBuildingOutlines, setImage } from "../content-actions";

export default async function CompoundPage() {
  const staff = await requireRole(["owner", "editor"]); // before any read
  const catalog = await getCatalog();
  const { project } = catalog;
  const recipients = staff.role === "owner" ? await withDb(readRecipients) : null;
  const paths = new Map(project.buildingPaths.map((p) => [p.building, p.d]));
  const shapes = listBuildingsIn(catalog).map((b) => ({ id: b.slug, label: b.name.en, points: pathToPoints(paths.get(b.slug) ?? "") }));
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>Compound · Admin</title>
      <h1 className="text-lead font-medium">Compound</h1>
      <ImageSlot label="Aerial render" render={project.aerial} assign={setImage.bind(null, { kind: "aerial" })} />
      <section aria-labelledby="outlines-h" className="flex flex-col gap-3">
        <h2 id="outlines-h" className="text-body font-medium">
          Building outlines
        </h2>
        <HotspotEditor render={project.aerial} mode="polygons" shapes={shapes} save={saveBuildingOutlines} />
      </section>
      {recipients && <AlertRecipientsForm initial={recipients} />}
    </main>
  );
}
