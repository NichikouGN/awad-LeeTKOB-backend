import { describe, expect, it } from "bun:test";
import { MemoryModelLedger } from "../src/modules/constraint-review/model-ledger";
import { ConstraintReviewService } from "../src/modules/constraint-review/service";

const input = {
  labId: "lab-timeout-test",
  statement: "Implement merge sort iteratively.",
  sourceCode: "int main() {\n  return 0;\n}",
  constraints: [
    { id: "C1", text: "Do not call `std::sort`." },
    { id: "C2", text: "Use iterative merge sort." },
    { id: "C3", text: "Keep auxiliary space O(n)." },
  ],
};

describe("Guardrail 3: Model timeout (fake model, no network)", () => {
  it("aborts a hanging model call, returns unsure, and still reviews later constraints", async () => {
    let firstSignal: AbortSignal | undefined;
    const service = new ConstraintReviewService({
      modelOff: false,
      timeoutMs: 15,
      model: {
        review: async (request) => {
          if (request.constraint.id === "C2") {
            firstSignal = request.signal;
            return new Promise(() => {});
          }
          return { verdict: "pass", evidence: [] };
        },
      },
    });

    const results = await service.review(input);

    expect(results[0]).toMatchObject({
      constraint: "C1",
      method: "hard_rule",
      verdict: "pass",
    });
    expect(results[1]).toMatchObject({
      constraint: "C2",
      method: "model",
      verdict: "unsure",
      evidence: [],
      reason: "model-timeout",
    });
    expect(firstSignal?.aborted).toBe(true);
    expect(results[2]).toMatchObject({
      constraint: "C3",
      method: "model",
      verdict: "pass",
      evidence: [],
    });
  });

  it("records uncertain budget usage when a timed-out call has a ledger reservation", async () => {
    const ledger = new MemoryModelLedger();
    const service = new ConstraintReviewService({
      modelOff: false,
      timeoutMs: 15,
      ledger,
      labBudgetMicros: 1_000,
      model: {
        estimateCostMicros: () => 250,
        invoke: async () => new Promise(() => {}),
        review: async () => new Promise(() => {}),
      },
    });

    const results = await service.review({
      ...input,
      constraints: [{ id: "C2", text: "Use iterative merge sort." }],
    });

    expect(results[0]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      reason: "model-timeout",
    });
    expect(ledger.records()).toHaveLength(1);
    expect(ledger.records()[0]).toMatchObject({
      status: "uncertain",
      reason: "model-timeout",
      output: { verdict: "unsure", evidence: [] },
    });
  });
});
