import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

// Driver errors quote the cluster hostname: the script must print the error name only.
it("prints no hostname when the connection fails", () => {
  const r = spawnSync("node", ["scripts/add-staff.ts", "a@b.co", "sales"], {
    env: { PATH: process.env.PATH, MONGODB_URI: "mongodb://nohost.invalid:1/?serverSelectionTimeoutMS=500&connectTimeoutMS=500", MONGODB_DB: "compound-dev" } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 20_000,
  });
  expect(r.status).toBe(1);
  expect(r.stderr).toMatch(/^add-staff failed: \w+$/m);
  expect(r.stderr).not.toContain(".invalid");
}, 30_000);
