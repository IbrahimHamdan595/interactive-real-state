// Run: MONGODB_DB=compound-dev node --env-file=.dev.vars scripts/add-staff.ts <email> <owner|sales|editor>
// Upserts one staff user by lower-cased email. Prints only "added <role>": the email stays out of logs and git.
import { connectClient } from "../src/server/db.ts";
import { parseStaffInput } from "../src/lib/staff.ts";

const [rawEmail, rawRole] = process.argv.slice(2);
// Arguments are checked before the environment, so a bad call never connects.
if (!rawEmail?.trim() || !rawRole) { console.error("usage: add-staff.ts <email> <owner|sales|editor>"); process.exit(1); }
const input = parseStaffInput(rawEmail, rawRole);
// Email first, then role, as before: the email is checked on its own so a bad email wins over a bad role.
if (!parseStaffInput(rawEmail, "sales")) { console.error("invalid email"); process.exit(1); }
if (!input) { console.error("role must be owner, sales or editor"); process.exit(1); }
const { email, role } = input;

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
