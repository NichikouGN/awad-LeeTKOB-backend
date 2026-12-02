import { describe, expect, it, mock } from "bun:test";
import { MemoryModelLedger } from "../src/modules/constraint-review/model-ledger";
import { ConstraintReviewService } from "../src/modules/constraint-review/service";
import {
  ReviewService,
  selectQueue,
  type ReviewRow,
} from "../src/modules/constraint-review/queue.service";

const sampleUsage = {
  provider: "gemini" as const,
  model: "fake-model",
  modelVersion: "fake-model-1",
  responseId: "resp-1",
  requestId: null,
  inputTokens: 100,
  outputTokens: 50,
  thinkingTokens: 0,
  totalTokens: 150,
  durationMs: 5,
  estimatedCostMicros: 600,
  billingTier: "paid" as const,
  costMicros: 600,
};

describe("Guardrail 4: Per-lab cost cap (fake model, no network)", () => {
  it("marks remaining constraints unsure when the lab cap is reached and shows the TA why", async () => {
    const ledger = new MemoryModelLedger();
    const invoke = mock(async () => ({
      output: { verdict: "pass", evidence: [] },
      usage: sampleUsage,
    }));

    const reviewer = new ConstraintReviewService({
      modelOff: false,
      ledger,
      labBudgetMicros: 1_000,
      model: {
        estimateCostMicros: () => 600,
        invoke,
        review: async () => ({ verdict: "pass", evidence: [] }),
      },
    });

    const verdicts = await reviewer.review({
      labId: "lab-cost-cap-1",
      submissionId: "sub-1",
      attemptNumber: 1,
      statement: "Implement merge sort without std::sort.",
      sourceCode: "int main() {\n  return 0;\n}",
      constraints: [
        { id: "C1", text: "Do not call `std::sort`." },
        { id: "C2", text: "Use divide and conquer." },
        { id: "C3", text: "Keep space complexity O(n)." },
        { id: "C4", text: "Use stable merging." },
      ],
    });

    // Hard rule still runs first at zero cost.
    expect(verdicts[0]).toMatchObject({
      constraint: "C1",
      method: "hard_rule",
      verdict: "pass",
    });
    // First semantic constraint fits within the 1,000 micro-USD cap.
    expect(verdicts[1]).toMatchObject({
      constraint: "C2",
      method: "model",
      verdict: "pass",
    });
    // Remaining semantic constraints exceed the cap and become unsure without calling the model.
    expect(verdicts[2]).toMatchObject({
      constraint: "C3",
      verdict: "unsure",
      evidence: [],
      reason: "model-budget-exhausted",
    });
    expect(verdicts[3]).toMatchObject({
      constraint: "C4",
      verdict: "unsure",
      evidence: [],
      reason: "model-budget-exhausted",
    });
    expect(invoke).toHaveBeenCalledTimes(1);

    // Verify the TA review queue surfaces those unsure items with the reason why.
    const reviewRows: ReviewRow[] = selectQueue(
      verdicts.map((v, idx) => ({
        id: `item-${idx}`,
        submissionId: "sub-1",
        studentName: "Alice",
        source: "int main() {\n  return 0;\n}",
        constraintId: v.constraint,
        constraintText: v.constraint,
        deduction: "2.00",
        proposedVerdict: v.verdict,
        proposalReason: v.reason ?? null,
        evidence: v.evidence,
        decision: null,
        version: 0,
        required: false,
        sampledPass: false,
      })),
    );

    const reviewService = new ReviewService(
      { list: async () => reviewRows, decide: mock(async () => {}) },
      { getById: mock(async () => ({}) as never) },
    );

    const queue = await reviewService.list({
      labId: "lab-cost-cap-1",
      userId: "ta-1",
      role: "TA",
    });
    const budgetItems = queue.items.filter(
      (item) => item.proposalReason === "model-budget-exhausted",
    );
    expect(budgetItems).toHaveLength(2);
    expect(budgetItems.map((item) => item.constraintId)).toEqual(["C3", "C4"]);
    for (const item of budgetItems) {
      expect(item.proposalReasonDetail).toContain("cost cap");
    }
  });
});
