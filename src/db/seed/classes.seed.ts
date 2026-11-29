import { eq } from "drizzle-orm";
import { db } from "../db";
import { classStudents, classTas, classes } from "../schema/classes.schema";
import { users } from "../schema/users.schema";

export async function seedClasses() {
  const [admin] = await db
    .select()
    .from(users)
    .where(eq(users.email, "seed:admin"));
  const [ta] = await db.select().from(users).where(eq(users.email, "seed:ta"));
  const [ta2] = await db
    .select()
    .from(users)
    .where(eq(users.email, "seed:ta2"));
  const [student] = await db
    .select()
    .from(users)
    .where(eq(users.email, "seed:student"));
  const [student2] = await db
    .select()
    .from(users)
    .where(eq(users.email, "seed:student2"));
  if (!admin || !ta || !ta2 || !student || !student2)
    throw new Error("Seed users must be created before classes");

  let [demoClass] = await db
    .select()
    .from(classes)
    .where(eq(classes.className, "Demo Programming Class"));
  if (!demoClass) {
    [demoClass] = await db
      .insert(classes)
      .values({
        className: "Demo Programming Class",
        invitationCode: "123456",
        createdByUserId: admin.userId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
  }

  let [demoClass2] = await db
    .select()
    .from(classes)
    .where(eq(classes.className, "Demo Programming Class 2"));
  if (!demoClass2) {
    [demoClass2] = await db
      .insert(classes)
      .values({
        className: "Demo Programming Class 2",
        invitationCode: "654321",
        createdByUserId: admin.userId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
  }

  await db
    .insert(classTas)
    .values([
      {
        classId: demoClass.classId,
        taUserId: ta.userId,
        assignedByUserId: admin.userId,
        assignedAt: new Date(),
      },
      {
        classId: demoClass2.classId,
        taUserId: ta2.userId,
        assignedByUserId: admin.userId,
        assignedAt: new Date(),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(classStudents)
    .values([
      {
        classId: demoClass.classId,
        studentUserId: student.userId,
        joinedAt: new Date(),
        // joinedVia: "staff",
        joinedByUserId: admin.userId,
      },
      {
        classId: demoClass.classId,
        studentUserId: student2.userId,
        joinedAt: new Date(),
        joinedByUserId: admin.userId,
      },
    ])
    .onConflictDoNothing();

  return {
    classId: demoClass.classId,
    adminId: admin.userId,
    taId: ta.userId,
    studentId: student.userId,
  };
}
