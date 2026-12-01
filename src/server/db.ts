import { getCloudflareContext } from "@opennextjs/cloudflare";
import { MongoClient, type Db } from "mongodb";

export type DbClient = { db(name: string): Db; close(): Promise<void> };
export type OpenClient = (uri: string) => Promise<DbClient>;

export const connectClient: OpenClient = (uri) =>
  new MongoClient(uri, { maxPoolSize: 1, minPoolSize: 0, serverSelectionTimeoutMS: 5000 }).connect();

// One client per call, never a shared module-level client: Workers can't reuse I/O across requests.
export async function withDb<T>(fn: (db: Db) => Promise<T>, open: OpenClient = connectClient): Promise<T> {
  // Secrets can be missing in a fresh deployment, so both values are checked before connecting.
  const { MONGODB_URI, MONGODB_DB } = getCloudflareContext().env as Partial<Record<"MONGODB_URI" | "MONGODB_DB", string>>;
  if (!MONGODB_URI) throw new Error("MONGODB_URI is not set");
  if (!MONGODB_DB) throw new Error("MONGODB_DB is not set");

  const client = await open(MONGODB_URI);
  try {
    return await fn(client.db(MONGODB_DB));
  } finally {
    await client.close();
  }
}
