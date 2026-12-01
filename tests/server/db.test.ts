import { beforeEach, expect, it, vi } from "vitest";
import type { Db } from "mongodb";

const env = vi.hoisted(() => ({}) as { MONGODB_URI?: string; MONGODB_DB?: string });
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env }) }));

const MongoClient = vi.hoisted(() =>
  vi.fn(
    class {
      connect() {
        return Promise.resolve(this);
      }
    },
  ),
);
vi.mock("mongodb", () => ({ MongoClient }));

import { connectClient, withDb, type OpenClient } from "@/server/db";

let client: { db: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> };
let open: ReturnType<typeof vi.fn>;
const run = <T>(fn: (db: Db) => Promise<T>) => withDb(fn, open as unknown as OpenClient);

beforeEach(() => {
  env.MONGODB_URI = "mongodb+srv://u:p@h/";
  env.MONGODB_DB = "compound_dev";
  client = { db: vi.fn((name: string) => ({ name })), close: vi.fn(async () => {}) };
  open = vi.fn(async () => client);
  MongoClient.mockClear();
});

it("returns fn result and closes the client", async () => {
  await expect(run(async () => "x")).resolves.toBe("x");
  expect(client.close).toHaveBeenCalledTimes(1);
});

it("closes the client when fn throws, and rethrows", async () => {
  await expect(
    run(async () => {
      throw new Error("boom");
    }),
  ).rejects.toThrow("boom");
  expect(client.close).toHaveBeenCalledTimes(1);
});

it("uses the database named by MONGODB_DB", async () => {
  await run(async (db) => db);
  expect(client.db).toHaveBeenCalledWith("compound_dev");
});

it("opens a separate client for each concurrent call", async () => {
  await Promise.all([run(async () => 1), run(async () => 2)]);
  expect(open).toHaveBeenCalledTimes(2);
});

it("fails with a clear message when MONGODB_URI is missing", async () => {
  env.MONGODB_URI = undefined;
  await expect(run(async () => 1)).rejects.toThrow("MONGODB_URI is not set");
  expect(open).not.toHaveBeenCalled();
});

it("fails with a clear message when MONGODB_DB is missing", async () => {
  env.MONGODB_DB = undefined;
  await expect(run(async () => 1)).rejects.toThrow("MONGODB_DB is not set");
  expect(open).not.toHaveBeenCalled();
});

it("connects with pool size 1 and a 5 s server selection timeout", async () => {
  await connectClient("mongodb+srv://u:p@h/");
  expect(MongoClient).toHaveBeenCalledWith(
    "mongodb+srv://u:p@h/",
    expect.objectContaining({ maxPoolSize: 1, minPoolSize: 0, serverSelectionTimeoutMS: 5000 }),
  );
});
