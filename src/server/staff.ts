import type { Role, Staff } from "./auth.ts";
import { withDb } from "./db.ts";

export const listStaff = (): Promise<Staff[]> =>
  withDb((db) => db.collection<Staff>("users").find({}, { projection: { _id: 0, email: 1, role: 1 } }).sort({ email: 1 }).toArray());

export const upsertStaff = (email: string, role: Role, by: string): Promise<unknown> =>
  withDb((db) => db.collection("users").updateOne({ email }, { $set: { email, role, updatedAt: new Date(), updatedBy: by } }, { upsert: true }));

export const deleteStaff = (email: string): Promise<boolean> =>
  withDb(async (db) => (await db.collection("users").deleteOne({ email })).deletedCount === 1);
