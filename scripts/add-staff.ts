// Run: MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/add-staff.ts <email> <owner|sales|editor>
// Upserts one staff user by lower-cased email. Prints only "added <role>": the email stays out of logs and git.
import { connectClient } from "../src/server/db.ts";
import type { Role } from "../src/server/auth.ts";

const roles: Role[] = ["owner", "sales", "editor"];
const [rawEmail, rawRole] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
const role = roles.find((r) => r === rawRole);
// Arguments are checked before the environment, so a bad call never connects.
if (!email || !rawRole) { console.error("usage: add-staff.ts <email> <owner|sales|editor>"); process.exit(1); }
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error("invalid email"); process.exit(1); }
if (!role) { console.error("role must be owner, sales or editor"); process.exit(1); }

const { MONGODB_URI, MONGODB_DB } = process.env;
if (!MONGODB_URI) { console.error("MONGODB_URI is not set"); process.exit(1); }
if (!MONGODB_DB) { console.error("MONGODB_DB is not set"); process.exit(1); }

let client: Awaited<ReturnType<typeof connectClient>> | undefined;
try {
  client = await connectClient(MONGODB_URI);
  await client.db(MONGODB_DB).collection("users").updateOne({ email }, { $set: { email, role } }, { upsert: true });
  console.log(`added ${role}`);
} catch (err) {
  const e = err as Error;
  // Driver messages can quote the URI or the key (e.g. a duplicate-key error), so both are redacted.
  const msg = String(e.message).replace(/mongodb(\+srv)?:\/\/\S+/g, "<uri>").replace(/\S+@\S+/g, "<email>");
  console.error(`add-staff failed: ${e.name}: ${msg}`);
  process.exitCode = 1;
} finally {
  await client?.close();
}
