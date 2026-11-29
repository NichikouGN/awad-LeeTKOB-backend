import { db } from "../db";
import { users } from "../schema/users.schema";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "../../modules/auth/auth.utils";

export async function seedUsers() {
  const now = new Date();
  const demoPasswordHash = await hashPassword("1234"); // Local demo password.

  const userSeed = [
    {
      email: "seed:admin",
      displayName: "Demo Admin",
      passwordHash:
        "$2b$12$MA1KkO1I3U8.AwuWQIOAY.HGEmqjxiqjA7pxxsIxdfRGoTeDSSFFS", //1234
      role: "ADMIN",
      userStatus: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      email: "seed:ta",
      displayName: "Demo TA",
      passwordHash: demoPasswordHash,
      role: "TA",
      userStatus: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      email: "seed:ta2",
      displayName: "Demo TA 2",
      passwordHash: demoPasswordHash,
      role: "TA",
      userStatus: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      email: "seed:student",
      displayName: "Demo Student",
      passwordHash: demoPasswordHash,
      role: "STU",
      userStatus: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      email: "seed:student2",
      displayName: "Demo Student 2",
      passwordHash: demoPasswordHash,
      role: "STU",
      userStatus: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
  ] satisfies (typeof users.$inferInsert)[];

  await db.insert(users).values(userSeed).onConflictDoNothing();
  // Repair the old placeholder without resetting an already changed password.
  await db
    .update(users)
    .set({ passwordHash: demoPasswordHash, updatedAt: now })
    .where(and(eq(users.email, "seed:ta"), eq(users.passwordHash, "123")));
  await db
    .update(users)
    .set({ passwordHash: demoPasswordHash, updatedAt: now })
    .where(and(eq(users.email, "seed:student"), eq(users.passwordHash, "123")));
}
