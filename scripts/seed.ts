// Run: MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/seed.ts
// Idempotent: inserts only documents that are missing (by natural key) and creates unique indexes.
// Never updates, deletes or drops anything, so re-running cannot overwrite live data such as unit statuses.
import { connectClient } from "../src/server/db.ts";
import { catalogDocs } from "../src/server/catalog-docs.ts";
import { project, buildings, unitTypes, units } from "../src/data/mock.ts";

const { MONGODB_URI, MONGODB_DB } = process.env;
if (!MONGODB_URI) { console.error("MONGODB_URI is not set"); process.exit(1); }
if (!MONGODB_DB) { console.error("MONGODB_DB is not set"); process.exit(1); }

const docs = catalogDocs({ project, buildings, unitTypes, units });
let client: Awaited<ReturnType<typeof connectClient>> | undefined;
try {
  client = await connectClient(MONGODB_URI);
  const db = client.db(MONGODB_DB);
  type Doc = { slug: string; building: string; code: string };
  const plan: [string, unknown[], (d: Doc) => object][] = [
    ["projects", docs.projects, (d) => ({ slug: d.slug })],
    ["buildings", docs.buildings, (d) => ({ slug: d.slug })],
    ["unitTypes", docs.unitTypes, (d) => ({ building: d.building, slug: d.slug })],
    ["units", docs.units, (d) => ({ code: d.code })],
  ];
  let inserted = 0;
  for (const [name, list, key] of plan) {
    for (const d of list as Doc[]) {
      // shortcut: existing documents are never touched, so a changed mock field does not reach Mongo on reseed; migrate with a one-off script when the schema changes.
      const r = await db.collection(name).updateOne(key(d), { $setOnInsert: d }, { upsert: true });
      inserted += r.upsertedCount;
    }
  }
  await db.collection("buildings").createIndex({ slug: 1 }, { unique: true });
  await db.collection("unitTypes").createIndex({ building: 1, slug: 1 }, { unique: true });
  await db.collection("units").createIndex({ code: 1 }, { unique: true });
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("media").createIndex({ key: 1 }, { unique: true });
  await db.collection("leads").createIndex({ ipHash: 1, createdAt: -1 });
  await db.collection("leads").createIndex({ project: 1, createdAt: -1 });
  const n = (c: string) => db.collection(c).countDocuments();
  console.log(`projects ${await n("projects")}, buildings ${await n("buildings")}, unitTypes ${await n("unitTypes")}, units ${await n("units")}`);
  console.log(`inserted ${inserted}`);
} catch (err) {
  const e = err as Error;
  console.error(`seed failed: ${e.name}: ${String(e.message).replace(/mongodb(\+srv)?:\/\/\S+/g, "<uri>")}`);
  process.exitCode = 1;
} finally {
  await client?.close();
}
