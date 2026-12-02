// shortcut: uses the sharp copy Next installs, not a declared dependency; fine for a one-off generator, declare it if the script becomes part of the build.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildings, project, unitTypes } from "../src/data/mock.ts";
import type { Render } from "../src/data/types.ts";

const STROKE = `fill="none" stroke="#6B7280" stroke-width="6"`;

async function write(r: Render, label: string, shapes: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${r.width}" height="${r.height}">
<rect width="100%" height="100%" fill="#4A4F57"/>${shapes}
<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="160" fill="#fff">${label}</text></svg>`;
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(`public${r.src}`, png);
}

mkdirSync("public/placeholders", { recursive: true });
const path = (d: string) => `<path d="${d}" ${STROKE}/>`;

await write(project.aerial, `AERIAL · ${project.name.en}`, project.buildingPaths.map((p) => path(p.d)).join(""));
for (const b of buildings) {
  if (b.tower) await write(b.tower, `TOWER · ${b.name.en}`, b.floors.map((f) => path(f.d)).join(""));
}
for (const t of unitTypes) {
  const code = t.slug.toUpperCase();
  await write(t.cutaway, `CUTAWAY · ${code}`, t.rooms.map((r) => `<circle cx="${r.dotX}" cy="${r.dotY}" r="24" ${STROKE}/>`).join(""));
  for (const r of t.rooms) await write(r.image, `ROOM · ${code} · ${r.name.en}`, "");
}
