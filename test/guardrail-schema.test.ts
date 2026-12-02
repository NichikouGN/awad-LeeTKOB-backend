import { describe, expect, it } from "bun:test";
import { ConstraintReviewService } from "../src/modules/constraint-review/service";

const baseInput = {
  statement: "Use recursion to compute factorial.",
  sourceCode: "int main() {\n  return 0;\n}",
  constraints: [
    { id: "C1", text: "Do not call `std::sort`." },
    { id: "C2", text: "Use recursion." },
  ],
};

function makeService(fakeOutput: unknown) {
  return new ConstraintReviewService({
    modelOff: false,
    model: {
      review: async () => fakeOutput,
    },
  });
}

describe("Guardrail 1: Schema validation (fake model, no network)", () => {
  it("turns invalid JSON string into unsure", async () => {
    const results = await makeService("{verdict: pass").review(baseInput);
    expect(results[0]).toMatchObject({
      constraint: "C1",
      method: "hard_rule",
      verdict: "pass",
    });
    expect(results[1]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      evidence: [],
      reason: "model-output-invalid",
    });
  });

  it("turns JSON inside a markdown code fence into unsure", async () => {
    const fenced = '```json\n{"verdict":"pass","evidence":[]}\n```';
    const results = await makeService(fenced).review(baseInput);
    expect(results[1]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      evidence: [],
      reason: "model-output-invalid",
    });
  });

  it("turns JSON preceded by prose into unsure", async () => {
    const withProse = 'Here is the result: {"verdict":"pass","evidence":[]}';
    const results = await makeService(withProse).review(baseInput);
    expect(results[1]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      evidence: [],
      reason: "model-output-invalid",
    });
  });

  it("turns an unknown verdict into unsure", async () => {
    const results = await makeService({
      verdict: "accepted",
      evidence: [],
    }).review(baseInput);
    expect(results[1]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      evidence: [],
      reason: "model-output-invalid",
    });
  });

  it("turns a missing constraint in batch output into unsure", async () => {
    const results = await makeService({
      verdicts: [{ constraint: "C99", verdict: "pass", evidence: [] }],
    }).review(baseInput);
    expect(results[1]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      evidence: [],
      reason: "model-output-invalid",
    });
  });

  it("turns a duplicate constraint in batch output into unsure", async () => {
    const results = await makeService({
      verdicts: [
        { constraint: "C2", verdict: "pass", evidence: [] },
        { constraint: "C2", verdict: "pass", evidence: [] },
      ],
    }).review(baseInput);
    expect(results[1]).toMatchObject({
      constraint: "C2",
      verdict: "unsure",
      evidence: [],
      reason: "model-output-invalid",
    });
  });

  it("accepts a valid raw JSON verdict string matching the schema", async () => {
    const results = await makeService(
      JSON.stringify({ verdict: "pass", evidence: [] }),
    ).review(baseInput);
    expect(results[1]).toMatchObject({
      constraint: "C2",
      method: "model",
      verdict: "pass",
      evidence: [],
    });
  });
});
