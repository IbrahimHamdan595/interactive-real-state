import { ImageSlot } from "@/components/admin/ImageSlot";
import { getCatalog } from "@/data";
import { requireRole } from "../guard";
import { setImage } from "../content-actions";

export default async function CompoundPage() {
  await requireRole(["owner", "editor"]); // before any read
  const { project } = await getCatalog();
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-8 pb-12 lg:px-12">
      <title>Compound · Admin</title>
      <h1 className="text-lead font-medium">Compound</h1>
      <ImageSlot label="Aerial render" render={project.aerial} assign={setImage.bind(null, { kind: "aerial" })} />
    </main>
  );
}
