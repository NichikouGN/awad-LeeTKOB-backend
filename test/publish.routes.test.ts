import { describe, expect, it, mock } from "bun:test";
import { Elysia } from "elysia";
import { AppError } from "../src/libs/errors/app-error";
import {
  selectQueue,
  type ReviewRow,
} from "../src/modules/constraint-review/queue.service";
import { createPublishModule } from "../src/modules/publish/publish.index";
import {
  PublishService,
  type PublishRepository,
  type StudentGradeView,
} from "../src/modules/publish/publish.service";
import { createJwtPlugins } from "../src/plugins/jwt.plugin";

const labId = "64d0d19e-73e8-4d19-bae2-1d6c0f10f397";
const now = new Date("2026-12-01T12:00:00.000Z");

function makeRow(
  id: string,
  verdict: "pass" | "violation" | "unsure",
  decided = false,
): ReviewRow {
  return {
    id,
    submissionId: "sub-1",
    studentName: "Student One",
    source: "int main() {\n  std::sort(a, a + n);\n}",
    constraintId: "C1",
    constraintText: "Do not call std::sort.",
    deduction: "2.50",
    proposedVerdict: verdict,
    proposalReason: null,
    evidence:
      verdict === "violation"
        ? [{ line: 2, text: "  std::sort(a, a + n);" }]
        : [],
    decision: decided
      ? {
          verdict: verdict === "violation" ? "violation" : "pass",
          reason: "Confirmed by TA",
          evidence:
            verdict === "violation"
              ? [{ line: 2, text: "  std::sort(a, a + n);" }]
              : [],
        }
      : null,
    version: decided ? 1 : 0,
    required: false,
    sampledPass: false,
  };
}

function makeTestHarness(options: { deadlineAt?: Date; rows?: ReviewRow[] }) {
  const jwt = createJwtPlugins({
    accessSecret: "publish-test-access",
    refreshSecret: "publish-test-refresh",
  });

  const deadlineAt = options.deadlineAt ?? new Date("2026-11-30T22:00:00.000Z");
  const queueRows = selectQueue(options.rows ?? [], "publish-test-seed");
  let publishedAt: string | null = null;

  const repository: PublishRepository = {
    async publish(input) {
      if (publishedAt) {
        return { labId: input.labId, status: "published", publishedAt };
      }
      if (input.now.getTime() < deadlineAt.getTime()) {
        throw new AppError(
          409,
          "The lab can be published after its submission deadline.",
          "deadline-not-passed",
        );
      }
      const pending = queueRows.filter((r) => r.required && !r.decision);
      if (pending.length > 0) {
        throw new AppError(
          409,
          "Resolve every review queue item before publishing.",
          "reviews-pending",
        );
      }
      publishedAt = input.now.toISOString();
      return { labId: input.labId, status: "published", publishedAt };
    },
    async getStudentGrade(input): Promise<StudentGradeView> {
      if (!publishedAt) {
        return {
          labId: input.labId,
          published: false,
          publishedAt: null,
          grade: null,
          deductions: [],
        };
      }
      const confirmedViolations = queueRows.filter(
        (r) => r.decision?.verdict === "violation",
      );
      const totalDeduction = confirmedViolations.reduce(
        (sum, r) => sum + Number(r.deduction),
        0,
      );
      return {
        labId: input.labId,
        published: true,
        publishedAt,
        grade: {
          baseScore: 10,
          score: Math.max(0, 10 - totalDeduction),
          gradeSource: "accepted_formula",
        },
        deductions: confirmedViolations.map((r) => ({
          constraintId: r.constraintId,
          amount: Number(r.deduction),
          reason: r.decision?.reason ?? "",
          evidence: r.decision?.evidence ?? [],
        })),
      };
    },
  };

  const labs = {
    getById: mock(
      async (actor: { labId: string; userId: string; role: string }) => {
        if (actor.labId !== labId) throw new AppError(404, "Lab not found");
        if (actor.role === "TA" && actor.userId !== "owner-ta") {
          throw new AppError(404, "Lab not found");
        }
        if (actor.role === "STU" && actor.userId !== "enrolled-stu") {
          throw new AppError(404, "Lab not found");
        }
        return {} as never;
      },
    ),
  };

  const publishService = new PublishService(repository, labs, () => now);
  const app = new Elysia().use(
    createPublishModule({ publishService, jwtAuth: jwt.jwtAuth }),
  );

  async function issueToken(userId: string, role: "TA" | "STU" | "ADMIN") {
    const issuer = new Elysia()
      .use(jwt.accessJwt)
      .get("/token", ({ access }) =>
        access.sign({ userId, role, type: "access" }),
      );
    return (await issuer.handle(new Request("http://localhost/token"))).text();
  }

  return { app, issueToken, queueRows };
}

describe("Human gate: Publish API and student deduction visibility", () => {
  it("refuses Publish for unauthenticated callers, students, admins, and TAs of another class", async () => {
    const { app, issueToken } = makeTestHarness({
      rows: [makeRow("v1", "violation", true)],
    });

    const studentToken = await issueToken("enrolled-stu", "STU");
    const adminToken = await issueToken("admin-1", "ADMIN");
    const otherTaToken = await issueToken("other-class-ta", "TA");

    for (const path of [
      `/labs/${labId}/publish`,
      `/api/v1/labs/${labId}/publish`,
    ]) {
      // Missing token -> 401 with WWW-Authenticate: Bearer
      const noAuth = await app.handle(
        new Request(`http://localhost${path}`, { method: "POST" }),
      );
      expect(noAuth.status).toBe(401);
      expect(noAuth.headers.get("www-authenticate")).toBe("Bearer");

      // Malformed token -> 401
      const badAuth = await app.handle(
        new Request(`http://localhost${path}`, {
          method: "POST",
          headers: { authorization: "Bearer not-a-real-jwt" },
        }),
      );
      expect(badAuth.status).toBe(401);

      // Student -> 403 forbidden
      const studentRes = await app.handle(
        new Request(`http://localhost${path}`, {
          method: "POST",
          headers: { authorization: `Bearer ${studentToken}` },
        }),
      );
      expect(studentRes.status).toBe(403);
      expect(studentRes.headers.get("content-type")).toContain(
        "application/problem+json",
      );

      // Admin -> 403 forbidden
      const adminRes = await app.handle(
        new Request(`http://localhost${path}`, {
          method: "POST",
          headers: { authorization: `Bearer ${adminToken}` },
        }),
      );
      expect(adminRes.status).toBe(403);

      // TA of another class -> 404 lab-not-found
      const otherTaRes = await app.handle(
        new Request(`http://localhost${path}`, {
          method: "POST",
          headers: { authorization: `Bearer ${otherTaToken}` },
        }),
      );
      expect(otherTaRes.status).toBe(404);
      expect(await otherTaRes.json()).toMatchObject({
        type: "https://leetkob.example/problems/lab-not-found",
        status: 404,
      });
    }
  });

  it("refuses Publish with 409 reviews-pending while any queued violation, unsure, or sampled pass is unreviewed", async () => {
    const { app, issueToken, queueRows } = makeTestHarness({
      rows: [
        makeRow("v1", "violation", true),
        makeRow("u1", "unsure", false),
        makeRow("p1", "pass", false),
      ],
    });
    const taToken = await issueToken("owner-ta", "TA");
    const studentToken = await issueToken("enrolled-stu", "STU");

    // Direct API publish fails while unsure & sampled pass are pending
    const pendingRes = await app.handle(
      new Request(`http://localhost/labs/${labId}/publish`, {
        method: "POST",
        headers: { authorization: `Bearer ${taToken}` },
      }),
    );
    expect(pendingRes.status).toBe(409);
    expect(pendingRes.headers.get("content-type")).toContain(
      "application/problem+json",
    );
    expect(await pendingRes.json()).toMatchObject({
      type: "https://leetkob.example/problems/reviews-pending",
      status: 409,
    });

    // Before Publish, student cannot see any deductions (even for decided violations!)
    const prePublishGrade = await app.handle(
      new Request(`http://localhost/labs/${labId}/grade`, {
        headers: { authorization: `Bearer ${studentToken}` },
      }),
    );
    expect(prePublishGrade.status).toBe(200);
    expect(await prePublishGrade.json()).toEqual({
      labId,
      published: false,
      publishedAt: null,
      grade: null,
      deductions: [],
    });

    // Resolve the unsure item, leaving ONLY the sampled pass pending -> still refused!
    const unsureRow = queueRows.find((r) => r.id === "u1");
    if (unsureRow) {
      unsureRow.decision = { verdict: "pass", reason: "OK", evidence: [] };
    }
    const sampledPendingRes = await app.handle(
      new Request(`http://localhost/api/v1/labs/${labId}/publish`, {
        method: "POST",
        headers: { authorization: `Bearer ${taToken}` },
      }),
    );
    expect(sampledPendingRes.status).toBe(409);
    expect(await sampledPendingRes.json()).toMatchObject({
      type: "https://leetkob.example/problems/reviews-pending",
      status: 409,
    });

    // Resolve the sampled pass -> now Publish succeeds!
    const passRow = queueRows.find((r) => r.id === "p1");
    if (passRow) {
      passRow.decision = {
        verdict: "pass",
        reason: "Spot checked",
        evidence: [],
      };
    }
    const publishRes = await app.handle(
      new Request(`http://localhost/labs/${labId}/publish`, {
        method: "POST",
        headers: { authorization: `Bearer ${taToken}` },
      }),
    );
    expect(publishRes.status).toBe(200);
    const publishedBody = await publishRes.json();
    expect(publishedBody).toEqual({
      labId,
      status: "published",
      publishedAt: now.toISOString(),
    });

    // Idempotent replay returns the same original timestamp
    const replayRes = await app.handle(
      new Request(`http://localhost/api/v1/labs/${labId}/publish`, {
        method: "POST",
        headers: { authorization: `Bearer ${taToken}` },
      }),
    );
    expect(replayRes.status).toBe(200);
    expect(await replayRes.json()).toEqual(publishedBody);

    // After Publish, student sees the published grade and TA-confirmed deduction
    const postPublishGrade = await app.handle(
      new Request(`http://localhost/labs/${labId}/grade`, {
        headers: { authorization: `Bearer ${studentToken}` },
      }),
    );
    expect(postPublishGrade.status).toBe(200);
    expect(await postPublishGrade.json()).toEqual({
      labId,
      published: true,
      publishedAt: now.toISOString(),
      grade: {
        baseScore: 10,
        score: 7.5,
        gradeSource: "accepted_formula",
      },
      deductions: [
        {
          constraintId: "C1",
          amount: 2.5,
          reason: "Confirmed by TA",
          evidence: [{ line: 2, text: "  std::sort(a, a + n);" }],
        },
      ],
    });
  });

  it("refuses Publish before the submission deadline and rejects non-empty bodies", async () => {
    const { app, issueToken } = makeTestHarness({
      deadlineAt: new Date("2026-12-05T22:00:00.000Z"),
      rows: [],
    });
    const taToken = await issueToken("owner-ta", "TA");

    const nonEmpty = await app.handle(
      new Request(`http://localhost/labs/${labId}/publish`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${taToken}`,
          "content-type": "application/json",
        },
        body: "{}",
      }),
    );
    expect(nonEmpty.status).toBe(400);
    expect(await nonEmpty.json()).toMatchObject({
      type: "https://leetkob.example/problems/validation",
      status: 400,
    });

    const beforeDeadline = await app.handle(
      new Request(`http://localhost/labs/${labId}/publish`, {
        method: "POST",
        headers: { authorization: `Bearer ${taToken}` },
      }),
    );
    expect(beforeDeadline.status).toBe(409);
    expect(await beforeDeadline.json()).toMatchObject({
      type: "https://leetkob.example/problems/deadline-not-passed",
      status: 409,
    });
  });
});
